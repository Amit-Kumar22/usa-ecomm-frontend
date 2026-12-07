'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, ImagePlus, Loader2, Trash2, X } from 'lucide-react';
import { useAuth } from '../../../context/AuthContext';
import { errorMessage, errorStatus, ISSUE_TYPE_LABELS } from '../../../lib/issues';
import { orderIssueService } from '../../../services/order-issue.service';
import type { CreateIssueRequest, Issue, IssueItemRequest, IssueType } from '../../../types/issue.types';
import type { OrderItem } from '../../../types/order.types';

const MAX_PHOTOS = 10;
const MAX_PHOTO_BYTES = 5 * 1024 * 1024;
const MAX_DESCRIPTION = 2000;
const ACCEPTED_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const ISSUE_TYPES: IssueType[] = ['DAMAGED', 'WRONG_ITEM', 'MISSING_ITEM'];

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
  if (!ACCEPTED_TYPES.includes(file.type.toLowerCase())) {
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
}: ReportIssueModalProps) {
  const { accessToken, logout } = useAuth();
  const [type, setType] = useState<IssueType>('DAMAGED');
  const [description, setDescription] = useState('');
  const [quantities, setQuantities] = useState<Record<string, number>>({});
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
  const selectedUnits = reportableOptions.reduce(
    (total, option) => total + (quantities[option.variantId] || 0),
    0,
  );
  const photoRequired = type === 'DAMAGED' || type === 'WRONG_ITEM';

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
    const remaining = MAX_PHOTOS - photos.length;
    if (incoming.length > remaining) {
      setError(`You can attach up to ${MAX_PHOTOS} photos.`);
    }
    const next: SelectedPhoto[] = [];
    for (const file of incoming.slice(0, Math.max(0, remaining))) {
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

    const trimmedDescription = description.trim();
    if (!trimmedDescription) {
      setError('Please describe what went wrong with this order.');
      return;
    }
    if (trimmedDescription.length > MAX_DESCRIPTION) {
      setError(`Description cannot exceed ${MAX_DESCRIPTION} characters.`);
      return;
    }

    const requestItems: IssueItemRequest[] = reportableOptions
      .filter((option) => (quantities[option.variantId] || 0) > 0)
      .map((option) => ({
        quantity: quantities[option.variantId],
        variantId: option.variantId,
      }));
    if (requestItems.length === 0) {
      setError('Select at least one product and quantity affected by the issue.');
      return;
    }
    if (photoRequired && photos.length === 0) {
      setError(`At least one photo is required for ${ISSUE_TYPE_LABELS[type].toLowerCase()} reports.`);
      return;
    }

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
      setError(errorMessage(cause, 'The issue could not be submitted. Please try again.'));
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  }

  return (
    <div
      className="modal-backdrop"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !submitting) onClose();
      }}
    >
      <section
        className="modal order-issue-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="report-issue-title"
      >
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
                      onChange={() => setType(option)}
                      disabled={submitting}
                    />
                    <span>{ISSUE_TYPE_LABELS[option]}</span>
                  </label>
                ))}
              </div>
            </fieldset>

            <div className="order-issue-fieldset">
              <div className="order-issue-label-row">
                <span className="order-issue-label">Affected products</span>
                <span className="order-issue-muted">{selectedUnits} unit{selectedUnits === 1 ? '' : 's'} selected</span>
              </div>
              {existingUnits > 0 && (
                <p className="order-issue-muted order-issue-units-note">
                  Units already included in active reports are excluded from the available quantity.
                </p>
              )}
              {reportableOptions.length ? (
                <div className="order-issue-product-list">
                  {reportableOptions.map((option) => {
                    const selected = quantities[option.variantId] || 0;
                    return (
                      <div className="order-issue-product" key={option.variantId}>
                        <div className="order-issue-product-copy">
                          <strong>{option.productName}</strong>
                          <span>{[option.variantName, option.sku].filter(Boolean).join(' · ') || 'Variant details unavailable'}</span>
                          <small>{option.available} of {option.purchased} unit{option.purchased === 1 ? '' : 's'} available</small>
                        </div>
                        <label className="order-issue-quantity">
                          <span>Quantity</span>
                          <input
                            type="number"
                            min={0}
                            max={option.available}
                            step={1}
                            value={selected}
                            onChange={(event) => setQuantity(option.variantId, Number(event.target.value), option.available)}
                            disabled={submitting}
                            aria-label={`Quantity of ${option.productName}`}
                          />
                        </label>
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
              <label className="order-issue-label" htmlFor="issue-description">Describe the issue</label>
              <textarea
                id="issue-description"
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                maxLength={MAX_DESCRIPTION}
                rows={5}
                placeholder="Include what you received, how it was damaged, or what is missing."
                disabled={submitting}
                required
              />
              <div className="order-issue-meta">
                <span>{photoRequired ? 'Photos are required for this report type.' : 'Photos are optional for this report type.'}</span>
                <span>{description.length}/{MAX_DESCRIPTION}</span>
              </div>
            </div>

            <div className="order-issue-fieldset">
              <div className="order-issue-label-row">
                <span className="order-issue-label">Photos</span>
                <span className="order-issue-muted">{photos.length}/{MAX_PHOTOS}</span>
              </div>
              <div className="order-issue-photo-upload">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  multiple
                  onChange={(event) => addFiles(event.target.files)}
                  disabled={submitting || photos.length >= MAX_PHOTOS}
                  id="issue-photos"
                />
                <label htmlFor="issue-photos" className={`order-issue-photo-add ${submitting || photos.length >= MAX_PHOTOS ? 'is-disabled' : ''}`}>
                  <ImagePlus size={19} />
                  <span>Add photos</span>
                  <small>JPEG, PNG or WebP · up to 5 MB each</small>
                </label>
              </div>
              {photos.length > 0 && (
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
                        <Trash2 size={14} />
                      </button>
                      {photo.status === 'error' && <span className="order-issue-photo-error">{photo.error}</span>}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {error && <div className="auth-error order-issue-form-error" role="alert">{error}</div>}

          <div className="modal-actions order-issue-modal-actions">
            <button className="btn outline" type="button" onClick={onClose} disabled={submitting}>
              Cancel
            </button>
            <button
              className="btn primary"
              type="submit"
              disabled={submitting || reportableOptions.length === 0 || !description.trim()}
            >
              {submitting ? <><Loader2 size={15} className="orders-spinning" /> Submitting…</> : 'Submit report'}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
