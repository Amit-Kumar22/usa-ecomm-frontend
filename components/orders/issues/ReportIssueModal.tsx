'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AlertCircle, ArrowRight, CheckCircle2, ImagePlus, Loader2, RefreshCw, X } from 'lucide-react';
import { useAuth } from '../../../context/AuthContext';
import { useExchangeSizes } from '../../../hooks/use-exchange-sizes';
import {
  errorMessage,
  errorStatus,
  ISSUE_TYPE_LABELS,
  ISSUE_TYPES,
  issuePhotosRequired,
  issueReportingWindow,
} from '../../../lib/issues';
import { orderIssueService } from '../../../services/order-issue.service';
import type { CreateIssueRequest, Issue, IssueItemRequest, IssueType } from '../../../types/issue.types';
import type { OrderItem } from '../../../types/order.types';

const MAX_PHOTO_BYTES = 5 * 1024 * 1024;
const MAX_DESCRIPTION = 2000;
const ACCEPTED_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const ISSUE_TYPE_HELP: Record<IssueType, string> = {
  DAMAGED: 'Broken or crushed item',
  WRONG_ITEM: 'Not what I ordered',
  MISSING_ITEM: 'Not in the box',
  SIZE_EXCHANGE: 'Need a different size',
};
const ISSUE_TYPE_FORM_LABELS: Record<IssueType, string> = {
  DAMAGED: 'Damaged',
  WRONG_ITEM: 'Wrong item',
  MISSING_ITEM: 'Missing item',
  SIZE_EXCHANGE: 'Size exchange',
};
const DESCRIPTION_PLACEHOLDERS: Record<IssueType, string> = {
  DAMAGED: 'Include what you received and how it was damaged.',
  WRONG_ITEM: 'Tell us what you received instead of what you ordered.',
  MISSING_ITEM: 'Tell us which items were missing from the parcel.',
  SIZE_EXCHANGE: 'Tell us why you need a different size, e.g. too tight at the shoulders.',
};

/** Turns a failed create-issue call into a message the customer can act on. */
function submitErrorMessage(cause: unknown): string {
  const message = errorMessage(cause, '');
  switch (errorStatus(cause)) {
    case 404:
      return 'This order, or one of the attached photos, could not be found. Remove the photos and add them again, or reload the order.';
    case 409:
      return `${message || 'Some of these units can no longer be reported.'} Reload the page to see the quantities still available.`;
    case 429:
      return 'Too many reports were sent in a short time. Please wait a moment and try again.';
    default:
      return message || 'The issue could not be submitted. Please try again.';
  }
}

interface ProductOption {
  available: number;
  productName: string;
  purchased: number;
  sku: string;
  used: number;
  variantId: string;
  variantName: string;
}

interface SelectedPhoto {
  error?: string;
  file: File;
  photoId?: string;
  status: 'idle' | 'uploading' | 'ready' | 'error';
  url: string;
}

interface ReportIssueModalProps {
  issues: Issue[];
  items: OrderItem[];
  onClose: () => void;
  onCreated: (issue: Issue) => void;
  orderId: string;
  presentation?: 'modal' | 'page';
  reportIssuesUntil?: string | null;
}

function buildProductOptions(items: OrderItem[], issues: Issue[]): ProductOption[] {
  const purchased = new Map<string, ProductOption>();
  for (const item of items) {
    const variantId = item.variantId?.trim();
    if (!variantId) continue;
    const quantity = Math.max(0, Number(item.quantity) || 0);
    const current = purchased.get(variantId);
    if (current) {
      current.purchased += quantity;
    } else {
      purchased.set(variantId, {
        available: 0,
        productName: item.productName || 'Product',
        purchased: quantity,
        sku: item.sku || '',
        used: 0,
        variantId,
        variantName: item.variantName || '',
      });
    }
  }

  for (const issue of issues) {
    if (issue.status === 'REJECTED') continue;
    for (const item of issue.items) {
      const current = purchased.get(item.variantId);
      if (current) current.used += Math.max(0, Number(item.quantity) || 0);
    }
  }

  return Array.from(purchased.values()).map((option) => ({
    ...option,
    available: Math.max(0, option.purchased - option.used),
  }));
}

function photoTypeError(file: File): string | null {
  const extension = file.name.split('.').pop()?.toLowerCase();
  const acceptedExtensions = ['jpg', 'jpeg', 'png', 'webp'];
  if (!ACCEPTED_TYPES.includes(file.type.toLowerCase()) && !acceptedExtensions.includes(extension || '')) {
    return `${file.name}: only JPEG, PNG, and WebP images are supported.`;
  }
  if (file.size > MAX_PHOTO_BYTES) {
    return `${file.name}: photos must be 5 MB or smaller.`;
  }
  if (file.size === 0) {
    return `${file.name}: this file is empty.`;
  }
  return null;
}

export default function ReportIssueModal({
  issues,
  items,
  onClose,
  onCreated,
  orderId,
  presentation = 'modal',
  reportIssuesUntil,
}: ReportIssueModalProps) {
  const { accessToken, logout } = useAuth();
  const [type, setType] = useState<IssueType>('DAMAGED');
  const [description, setDescription] = useState('');
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  /** SIZE_EXCHANGE: ordered variantId → replacement variantId. */
  const [exchangeChoices, setExchangeChoices] = useState<Record<string, string>>({});
  const [photos, setPhotos] = useState<SelectedPhoto[]>([]);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const photoUrls = useRef<string[]>([]);
  const submittingRef = useRef(false);

  const productOptions = useMemo(
    () => buildProductOptions(items, issues),
    [items, issues],
  );
  const reportableOptions = useMemo(
    () => productOptions.filter((option) => option.available > 0),
    [productOptions],
  );
  const existingUnits = productOptions.reduce((total, option) => total + option.used, 0);
  const isPage = presentation === 'page';
  const isExchange = type === 'SIZE_EXCHANGE';
  const photosRequired = issuePhotosRequired(type);
  const { sizes: exchangeSizes, loading: exchangeLoading, retry: retryExchangeSizes } = useExchangeSizes(items, isExchange);
  /** In SIZE_EXCHANGE mode, items without a choosable size cannot be part of the report. */
  const isBlocked = (variantId: string) => isExchange && exchangeSizes[variantId]?.status !== 'ready';
  const selectedUnits = reportableOptions.reduce(
    (total, option) => total + (isBlocked(option.variantId) ? 0 : quantities[option.variantId] || 0),
    0,
  );
  const readyPhotos = photos.filter((photo) => photo.photoId).length;
  const uploadingPhotos = photos.filter((photo) => photo.status === 'uploading').length;

  useEffect(() => {
    return () => {
      photoUrls.current.forEach((url) => URL.revokeObjectURL(url));
      photoUrls.current = [];
    };
  }, []);

  useEffect(() => {
    if (!submitting) return;
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [submitting]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !submittingRef.current) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  function setQuantity(variantId: string, nextValue: number, available: number) {
    const normalized = Number.isFinite(nextValue)
      ? Math.max(0, Math.min(available, Math.floor(nextValue)))
      : 0;
    setQuantities((current) => ({ ...current, [variantId]: normalized }));
  }

  function addFiles(fileList: FileList | null) {
    if (!fileList) return;
    setError('');
    const incoming = Array.from(fileList);
    const next: SelectedPhoto[] = [];
    for (const file of incoming) {
      const typeError = photoTypeError(file);
      if (typeError) {
        setError(typeError);
        continue;
      }
      const url = URL.createObjectURL(file);
      photoUrls.current.push(url);
      next.push({ file, status: 'idle', url });
    }
    if (next.length) setPhotos((current) => [...current, ...next]);
    if (fileInputRef.current) fileInputRef.current.value = '';
  }

  function removePhoto(index: number) {
    setPhotos((current) => {
      const target = current[index];
      if (target) {
        URL.revokeObjectURL(target.url);
        photoUrls.current = photoUrls.current.filter((url) => url !== target.url);
      }
      return current.filter((_, itemIndex) => itemIndex !== index);
    });
  }

  async function uploadPendingPhotos(): Promise<SelectedPhoto[]> {
    if (!accessToken) throw new Error('Please sign in again to report an issue.');
    let snapshot = photos.map((photo) => ({ ...photo }));
    for (let index = 0; index < snapshot.length; index += 1) {
      if (snapshot[index].photoId) continue;
      snapshot = snapshot.map((photo, photoIndex) => (
        photoIndex === index ? { ...photo, status: 'uploading', error: undefined } : photo
      ));
      setPhotos(snapshot);
      try {
        const photoId = await orderIssueService.uploadPhoto(orderId, snapshot[index].file, accessToken);
        snapshot = snapshot.map((photo, photoIndex) => (
          photoIndex === index ? { ...photo, photoId, status: 'ready' } : photo
        ));
        setPhotos(snapshot);
      } catch (cause) {
        if (errorStatus(cause) === 401) logout();
        const message = errorMessage(cause, 'The photo could not be uploaded.');
        snapshot = snapshot.map((photo, photoIndex) => (
          photoIndex === index ? { ...photo, status: 'error', error: message } : photo
        ));
        setPhotos(snapshot);
        throw new Error(message);
      }
    }
    return snapshot;
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submittingRef.current) return;
    setError('');

    const deadline = issueReportingWindow(reportIssuesUntil);
    if (!deadline.canReport) {
      setError(deadline.label);
      return;
    }

    const trimmedDescription = description.trim();
    if (!trimmedDescription) {
      setError('Please describe what went wrong with this order.');
      return;
    }
    if (trimmedDescription.length > MAX_DESCRIPTION) {
      setError(`Description cannot exceed ${MAX_DESCRIPTION} characters.`);
      return;
    }

    const selectedOptions = reportableOptions.filter(
      (option) => (quantities[option.variantId] || 0) > 0 && !isBlocked(option.variantId),
    );
    if (selectedOptions.length === 0) {
      setError(isExchange
        ? 'Select at least one item and the number of units to exchange.'
        : 'Select at least one product and quantity affected by the issue.');
      return;
    }
    const overLimit = selectedOptions.find((option) => quantities[option.variantId] > option.available);
    if (overLimit) {
      setError(`You can report at most ${overLimit.available} unit${overLimit.available === 1 ? '' : 's'} of ${overLimit.productName}.`);
      return;
    }
    if (isExchange) {
      const missingSize = selectedOptions.find((option) => {
        const choice = exchangeChoices[option.variantId];
        const state = exchangeSizes[option.variantId];
        return !choice || !state?.options.some((size) => size.variantId === choice && !size.disabledReason);
      });
      if (missingSize) {
        setError(`Choose the size you want instead for ${missingSize.productName}.`);
        return;
      }
    }
    if (photosRequired && photos.length === 0) {
      setError(`Please add at least one photo showing the ${type === 'DAMAGED' ? 'damage' : 'item you received'}.`);
      return;
    }

    const requestItems: IssueItemRequest[] = selectedOptions.map((option) => ({
      ...(isExchange ? { exchangeVariantId: exchangeChoices[option.variantId] } : {}),
      quantity: quantities[option.variantId],
      variantId: option.variantId,
    }));
    submittingRef.current = true;
    setSubmitting(true);
    try {
      const uploaded = await uploadPendingPhotos();
      const photoIds = Array.from(new Set(uploaded
        .map((photo) => photo.photoId)
        .filter((id): id is string => Boolean(id))));
      if (photoIds.length !== uploaded.length) {
        throw new Error('Some photos were not uploaded. Please retry the missing uploads.');
      }
      const currentDeadline = issueReportingWindow(reportIssuesUntil);
      if (!currentDeadline.canReport) {
        throw new Error(currentDeadline.label);
      }

      const payload: CreateIssueRequest = {
        description: trimmedDescription,
        items: requestItems,
        photoIds,
        type,
      };
      const created = await orderIssueService.createIssue(orderId, payload, accessToken);
      onCreated(created);
    } catch (cause) {
      if (errorStatus(cause) === 401) {
        logout();
        return;
      }
      setError(submitErrorMessage(cause));
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  }

  return (
    <div
      className={isPage ? 'order-issue-report-form' : 'modal-backdrop'}
      role="presentation"
      onMouseDown={(event) => {
        if (!isPage && event.target === event.currentTarget && !submitting) onClose();
      }}
    >
      <section
        className={isPage ? 'order-issue-page-form' : 'modal order-issue-modal'}
        role={isPage ? undefined : 'dialog'}
        aria-modal={isPage ? undefined : 'true'}
        aria-labelledby="report-issue-title"
      >
        {!isPage && (
          <>
            <button
              className="orders-modal-close"
              type="button"
              aria-label="Close report issue dialog"
              onClick={onClose}
              disabled={submitting}
            >
              <X size={18} />
            </button>
            <p className="orders-eyebrow">Order support</p>
            <h2 id="report-issue-title">Report an issue</h2>
            <p className="muted order-issue-modal-intro">
              Tell us which products were affected and attach clear photos where relevant. Reports are reviewed by our support team.
            </p>
          </>
        )}

        <form onSubmit={submit}>
          <div className="order-issue-form-grid">
            <fieldset className="order-issue-fieldset">
              <legend>What went wrong?</legend>
              <div className="order-issue-type-grid">
                {ISSUE_TYPES.map((option) => (
                  <label key={option} className={`order-issue-type ${type === option ? 'is-selected' : ''}`}>
                    <input
                      type="radio"
                      name="issue-type"
                      value={option}
                      checked={type === option}
                      onChange={() => { setType(option); setError(''); }}
                      disabled={submitting}
                    />
                    <span>
                      <strong>{isPage ? ISSUE_TYPE_FORM_LABELS[option] : ISSUE_TYPE_LABELS[option]}</strong>
                      {isPage && <small>{ISSUE_TYPE_HELP[option]}</small>}
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>

            <div className="order-issue-fieldset">
              <div className="order-issue-label-row">
                <span className="order-issue-label">{isPage ? 'Which items?' : 'Affected products'}</span>
                {!isPage && <span className="order-issue-muted">{selectedUnits} unit{selectedUnits === 1 ? '' : 's'} selected</span>}
              </div>
              {existingUnits > 0 && (
                <p className="order-issue-muted order-issue-units-note">
                  Units in reports that have not been rejected are excluded from the available quantity.
                </p>
              )}
              {reportableOptions.length ? (
                <div className="order-issue-product-list">
                  {reportableOptions.map((option) => {
                    const selected = quantities[option.variantId] || 0;
                    const sizeState = exchangeSizes[option.variantId];
                    const exchangeBlocked = isBlocked(option.variantId);
                    const choice = exchangeChoices[option.variantId] || '';
                    const chosen = sizeState?.options.find((size) => size.variantId === choice);
                    return (
                      <div
                        className={`order-issue-product ${isExchange ? 'has-exchange' : ''} ${exchangeBlocked ? 'is-blocked' : ''}`}
                        key={option.variantId}
                      >
                        <input
                          className="order-issue-product-check"
                          type="checkbox"
                          checked={selected > 0 && !exchangeBlocked}
                          onChange={(event) => setQuantity(option.variantId, event.target.checked ? 1 : 0, option.available)}
                          disabled={submitting || exchangeBlocked}
                          aria-label={`Select ${option.productName} as an affected product`}
                        />
                        <span className="order-issue-product-thumb" aria-hidden="true" />
                        <div className="order-issue-product-copy">
                          <strong>{option.productName}</strong>
                          <span>{[option.variantName, option.sku].filter(Boolean).join(' · ') || 'Variant details unavailable'}</span>
                          <small>
                            {isPage
                              ? `${option.available} available`
                              : `${option.available} of ${option.purchased} unit${option.purchased === 1 ? '' : 's'} available`}
                          </small>
                        </div>
                        <label className="order-issue-quantity">
                          <span>{isPage ? 'Qty' : 'Quantity'}</span>
                          <select
                            value={selected || 1}
                            onChange={(event) => setQuantity(option.variantId, Number(event.target.value), option.available)}
                            disabled={submitting}
                            aria-label={`Quantity of ${option.productName}`}
                          >
                            {Array.from({ length: option.available }, (_, index) => index + 1).map((quantity) => (
                              <option key={quantity} value={quantity}>{quantity}</option>
                            ))}
                          </select>
                        </label>
                        {isExchange && (
                          <div className="order-issue-exchange">
                            {!sizeState || sizeState.status === 'loading' ? (
                              <span className="order-issue-exchange-note" role="status">
                                <Loader2 size={12} className="orders-spinning" /> Loading sizes…
                              </span>
                            ) : sizeState.status === 'ready' ? (
                              <>
                                <span className="order-issue-exchange-from">
                                  {option.variantName || option.sku || 'Ordered size'} <ArrowRight size={11} aria-hidden="true" />
                                </span>
                                <div className="order-issue-size-options" role="radiogroup" aria-label={`Size wanted instead for ${option.productName}`}>
                                  {sizeState.options.map((size) => (
                                    <label
                                      key={size.variantId}
                                      className={`order-issue-size ${choice === size.variantId ? 'is-selected' : ''} ${size.disabledReason ? 'is-disabled' : ''}`}
                                      title={size.disabledReason || (size.sku ? `SKU ${size.sku}` : undefined)}
                                    >
                                      <input
                                        type="radio"
                                        name={`exchange-${option.variantId}`}
                                        value={size.variantId}
                                        checked={choice === size.variantId}
                                        disabled={submitting || Boolean(size.disabledReason)}
                                        onChange={() => {
                                          setExchangeChoices((current) => ({ ...current, [option.variantId]: size.variantId }));
                                          if (!selected) setQuantity(option.variantId, 1, option.available);
                                        }}
                                      />
                                      <span>{size.label}</span>
                                      {size.disabledReason && <small>{size.disabledReason}</small>}
                                    </label>
                                  ))}
                                </div>
                                {chosen && (
                                  <span className="order-issue-exchange-note is-chosen">
                                    New size: <b>{chosen.label}</b>{chosen.sku ? ` · ${chosen.sku}` : ''}
                                  </span>
                                )}
                              </>
                            ) : (
                              <span className="order-issue-exchange-note is-muted">
                                <AlertCircle size={12} /> {sizeState.message}
                                {sizeState.status === 'error' && (
                                  <button type="button" className="order-issue-exchange-retry" onClick={retryExchangeSizes} disabled={exchangeLoading}>
                                    <RefreshCw size={11} /> Retry
                                  </button>
                                )}
                              </span>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="order-issue-empty-products">
                  <AlertCircle size={16} />
                  <span>
                    {productOptions.length
                      ? 'Every unit in this order is already included in an active issue report.'
                      : 'This order does not have reportable product variants.'}
                  </span>
                </div>
              )}
            </div>

            <div className="order-issue-fieldset">
              <label className="order-issue-label" htmlFor="issue-description">{isPage ? 'Tell us more' : 'Describe the issue'}</label>
              <textarea
                id="issue-description"
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                maxLength={MAX_DESCRIPTION}
                rows={isPage ? 4 : 5}
                placeholder={DESCRIPTION_PLACEHOLDERS[type]}
                disabled={submitting}
                required
              />
              <div className={`order-issue-meta ${isPage ? 'is-page-hidden' : ''}`}>
                <span>Share any details that will help us investigate.</span>
                <span>{description.length}/{MAX_DESCRIPTION}</span>
              </div>
            </div>

            <div className="order-issue-fieldset">
              <div className="order-issue-label-row">
                <span className="order-issue-label">
                  {isPage ? 'Photos (JPEG, PNG or WebP)' : 'Photos'}
                  <em className={`order-issue-photo-rule ${photosRequired ? 'is-required' : ''}`}>
                    {photosRequired ? 'Required' : 'Optional'}
                  </em>
                </span>
                <span className="order-issue-muted">
                  {uploadingPhotos > 0
                    ? `Uploading ${readyPhotos + uploadingPhotos} of ${photos.length}…`
                    : photos.length > 0 ? `${readyPhotos} of ${photos.length} uploaded` : isPage ? 'Up to 5 MB each' : ' '}
                </span>
              </div>
              <div className="order-issue-photo-upload">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  multiple
                  onChange={(event) => addFiles(event.target.files)}
                  disabled={submitting}
                  id="issue-photos"
                />
                {!isPage && (
                  <label htmlFor="issue-photos" className={`order-issue-photo-add ${submitting ? 'is-disabled' : ''}`}>
                    <ImagePlus size={19} />
                    <span>Add photos</span>
                    <small>JPEG, PNG or WebP · up to 5 MB each</small>
                  </label>
                )}
              </div>
              {(photos.length > 0 || isPage) && (
                <div className="order-issue-photo-previews">
                  {photos.map((photo, index) => (
                    <div className={`order-issue-photo-preview ${photo.status}`} key={`${photo.file.name}-${index}`}>
                      <img src={photo.url} alt={`Selected photo ${index + 1}`} />
                      {photo.status === 'uploading' && (
                        <span className="order-issue-photo-status"><Loader2 size={15} className="orders-spinning" /></span>
                      )}
                      {photo.status === 'ready' && (
                        <span className="order-issue-photo-status is-ready"><CheckCircle2 size={15} /></span>
                      )}
                      <button
                        type="button"
                        className="order-issue-photo-remove"
                        onClick={() => removePhoto(index)}
                        aria-label={`Remove photo ${index + 1}`}
                        disabled={submitting}
                      >
                        <X size={14} />
                      </button>
                      {photo.status === 'error' && <span className="order-issue-photo-error">{photo.error}</span>}
                    </div>
                  ))}
                  {isPage && (
                    <label htmlFor="issue-photos" className={`order-issue-photo-add ${submitting ? 'is-disabled' : ''}`}>
                      <ImagePlus size={17} />
                      <span>Add photo</span>
                    </label>
                  )}
                </div>
              )}
            </div>
          </div>

          {error && <div className="auth-error order-issue-form-error" role="alert">{error}</div>}

          <div className={`modal-actions order-issue-modal-actions ${isPage ? 'order-issue-page-actions' : ''}`}>
            {!isPage && (
              <button className="btn outline" type="button" onClick={onClose} disabled={submitting}>
                Cancel
              </button>
            )}
            <button
              className="btn primary"
              type="submit"
              disabled={submitting || reportableOptions.length === 0 || !description.trim() || selectedUnits === 0 || (isExchange && exchangeLoading)}
              aria-busy={submitting || undefined}
            >
              {submitting ? <><Loader2 size={15} className="orders-spinning" /> Submitting…</> : 'Submit report'}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
