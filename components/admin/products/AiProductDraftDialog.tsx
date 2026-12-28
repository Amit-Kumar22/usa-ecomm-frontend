'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  ImagePlus,
  Info,
  Loader2,
  RotateCcw,
  Sparkles,
  Tag,
  Upload,
  X,
} from 'lucide-react';
import { adminMediaService } from '../../../services/admin/admin-media.service';
import { adminProductAiDraftService } from '../../../services/admin/admin-product-ai-draft.service';
import { toAdminError } from '../../../lib/admin-api-errors';
import type { ApiError } from '../../../lib/api';
import {
  buildDraftSuggestions,
  currentValueOf,
  draftProviders,
  displayValue,
  isEmptySuggestionValue,
  sameValue,
  suggestionsToFormValues,
  wouldOverwrite,
  type AiDraftContext,
  type AiDraftCurrentForm,
  type AiDraftFormValues,
  type BuiltDraft,
  type DraftSuggestion,
  type SuggestionGroup,
  type SuggestionKey,
  type SuggestionValue,
} from '../../../lib/product-ai-draft';
import { ALLERGEN_OPTIONS, type ProductType } from '../../../types/product.types';
import type { ProductDraftProvider, ProductDraftStatus } from '../../../types/product-ai-draft.types';
import type { AdminCategory } from '../../../types/category.types';
import AiComplianceBox from './AiComplianceBox';
import AiSourceBadge from './AiSourceBadge';
import styles from './AiProductDraft.module.css';

// Media API: JPEG/PNG/WebP, 5 MB by default. AI drafts read at most 5 photos.
const ACCEPTED_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_FILE_BYTES = 5 * 1024 * 1024;
const MAX_PHOTOS = 5;
const MAX_NOTES = 2000;
// Up to about 90 seconds when the backup model is used; allow headroom for network latency.
const GENERATE_TIMEOUT_MS = 110_000;

const NOTE_EXAMPLES: Record<ProductType, string> = {
  APPAREL: 'Banarasi silk lehenga, maroon with gold zari, sizes S M L XL, semi-stitched, dry clean only.',
  FOOD: 'Traditional Gaya Thekua, handmade Bihari sweet, 500g pack.',
};

const GROUP_ORDER: SuggestionGroup[] = ['Basic details', 'Details', 'Food', 'Nutrition facts', 'Clothing', 'SEO'];

type PhotoStatus = 'pending' | 'uploading' | 'processing' | 'ready' | 'unverified' | 'error';

interface DraftPhoto {
  id: string;
  file: File;
  previewUrl: string;
  status: PhotoStatus;
  progress: number;
  /** Kept across retries so successful uploads are not repeated. */
  assetId?: string;
  error?: string;
}

interface ReviewRow {
  suggestion: DraftSuggestion;
  value: SuggestionValue;
  accepted: boolean;
}

type Step = 'input' | 'working' | 'review' | 'confirm';
type Phase = 'upload' | 'generate';

interface AiProductDraftDialogProps {
  open: boolean;
  token: string | null;
  categories: AdminCategory[];
  initialProductType: ProductType | '';
  currentForm: AiDraftCurrentForm;
  /** Which AIs the server has. */
  status: ProductDraftStatus | null;
  onApply: (values: AiDraftFormValues, appliedCount: number, context: AiDraftContext) => void;
  onClose: () => void;
}

let photoSeq = 0;

function formatBytes(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function isAbort(error: unknown): boolean {
  return error instanceof DOMException && error.name === 'AbortError';
}

function apiStatus(error: unknown): number | undefined {
  return error instanceof Error ? (error as ApiError).status : undefined;
}

/** The backend's own message, if it sent one (not the generic "(status)" fallback). */
function backendMessage(error: unknown): string | null {
  const data = error instanceof Error ? (error as ApiError).data : null;
  if (data && typeof data === 'object') {
    const d = data as Record<string, unknown>;
    const message = d.message ?? d.detail;
    if (typeof message === 'string' && message.trim()) return message.trim();
  }
  return null;
}

export default function AiProductDraftDialog({
  open,
  token,
  categories,
  initialProductType,
  currentForm,
  status: aiStatus,
  onApply,
  onClose,
}: AiProductDraftDialogProps) {
  const [productType, setProductType] = useState<ProductType | ''>(initialProductType);
  const [notes, setNotes] = useState('');
  const providers = useMemo(() => draftProviders(aiStatus), [aiStatus]);
  const [provider, setProvider] = useState<ProductDraftProvider>(providers.initial);
  const [photos, setPhotos] = useState<DraftPhoto[]>([]);
  const [step, setStep] = useState<Step>('input');
  const [phase, setPhase] = useState<Phase>('upload');
  const [error, setError] = useState('');
  const [inputError, setInputError] = useState('');
  const [elapsed, setElapsed] = useState(0);
  const [draft, setDraft] = useState<BuiltDraft | null>(null);
  const [rows, setRows] = useState<ReviewRow[]>([]);
  const [dragOver, setDragOver] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const photosRef = useRef<DraftPhoto[]>([]);
  const busyRef = useRef(false);
  const controllerRef = useRef<AbortController | null>(null);
  const timedOutRef = useRef(false);

  photosRef.current = photos;

  // Follow the form's product type while the admin has not started a draft.
  useEffect(() => {
    if (open && step === 'input' && !draft && initialProductType) setProductType(initialProductType);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initialProductType]);

  // Release previews and stop any request when the dialog is unmounted.
  useEffect(() => () => {
    controllerRef.current?.abort();
    photosRef.current.forEach((p) => URL.revokeObjectURL(p.previewUrl));
  }, []);

  useEffect(() => {
    if (step !== 'working' || phase !== 'generate') return;
    const started = Date.now();
    setElapsed(0);
    const timer = setInterval(() => setElapsed(Math.floor((Date.now() - started) / 1000)), 1000);
    return () => clearInterval(timer);
  }, [step, phase]);

  const working = step === 'working';

  const requestClose = useCallback(() => {
    if (busyRef.current) return;
    onClose();
  }, [onClose]);

  const updatePhoto = (id: string, patch: Partial<DraftPhoto>) => {
    setPhotos((current) => current.map((p) => (p.id === id ? { ...p, ...patch } : p)));
  };

  const addFiles = (fileList: FileList | File[]) => {
    const files = Array.from(fileList);
    if (files.length === 0) return;
    const problems: string[] = [];
    const room = MAX_PHOTOS - photosRef.current.length;
    const accepted: DraftPhoto[] = [];
    for (const file of files) {
      if (!ACCEPTED_TYPES.includes(file.type)) {
        problems.push(`${file.name}: only JPEG, PNG or WebP images are supported.`);
      } else if (file.size > MAX_FILE_BYTES) {
        problems.push(`${file.name}: ${formatBytes(file.size)} is over the 5 MB limit.`);
      } else if (file.size === 0) {
        problems.push(`${file.name}: the file is empty.`);
      } else if (accepted.length >= room) {
        problems.push(`Only ${MAX_PHOTOS} photos can be used for one draft; ${file.name} was skipped.`);
      } else {
        photoSeq += 1;
        accepted.push({
          id: `photo-${photoSeq}`,
          file,
          previewUrl: URL.createObjectURL(file),
          status: 'pending',
          progress: 0,
        });
      }
    }
    if (accepted.length) setPhotos((current) => [...current, ...accepted]);
    setInputError(problems.join(' '));
  };

  const removePhoto = (id: string) => {
    if (busyRef.current) return;
    setPhotos((current) => {
      const target = current.find((p) => p.id === id);
      if (target) URL.revokeObjectURL(target.previewUrl);
      return current.filter((p) => p.id !== id);
    });
  };

  /** Uploads photos that are not READY yet; returns their asset IDs in display order. */
  const uploadPhotos = async (signal: AbortSignal): Promise<string[]> => {
    const ids: string[] = [];
    let failed = 0;
    for (const photo of photosRef.current) {
      if (photo.status === 'ready' && photo.assetId) {
        ids.push(photo.assetId);
        continue;
      }
      let assetId = photo.assetId;
      try {
        let ready = false;
        if (!assetId) {
          updatePhoto(photo.id, { status: 'uploading', progress: 0, error: undefined });
          const media = await adminMediaService.uploadWithProgress(
            photo.file,
            token,
            (loaded, total) => updatePhoto(photo.id, { progress: Math.min(99, Math.round((loaded / total) * 100)) }),
            signal,
          );
          if (!media?.publicId) throw new Error('The media upload did not return an asset ID.');
          assetId = media.publicId;
          ready = media.status === 'READY';
          updatePhoto(photo.id, { assetId });
        }
        if (!ready) {
          updatePhoto(photo.id, { status: 'processing', error: undefined });
          const completed = await adminMediaService.complete(assetId, token);
          if (completed?.status && completed.status !== 'READY') {
            throw new Error('The photo is still being processed. Try again in a moment.');
          }
          assetId = completed?.publicId || assetId;
        }
        updatePhoto(photo.id, { status: 'ready', progress: 100, assetId, error: undefined });
        ids.push(assetId);
      } catch (uploadError: unknown) {
        if (isAbort(uploadError) || signal.aborted) throw uploadError;
        const status = apiStatus(uploadError);
        if (status === 401 || status === 403) throw uploadError;
        failed += 1;
        // 400/404 from /complete means the stored file was rejected or deleted: upload it again next time.
        const dropAsset = status === 400 || status === 404 || status === 413;
        updatePhoto(photo.id, {
          status: 'error',
          progress: 0,
          assetId: dropAsset ? undefined : assetId,
          error: status === 413
            ? 'The photo is too large for the server.'
            : status === 400
              ? backendMessage(uploadError) ?? 'Not a valid JPEG, PNG or WebP image, or too large.'
              : toAdminError(uploadError, 'Upload failed.', 'Photo').message,
        });
      }
    }
    if (failed > 0) {
      throw new Error(
        `${failed} photo${failed === 1 ? '' : 's'} could not be uploaded. Remove ${failed === 1 ? 'it' : 'them'} or try again; photos that uploaded will not be sent again.`,
      );
    }
    return ids;
  };

  const generate = async () => {
    if (busyRef.current) return;
    setError('');
    if (productType !== 'FOOD' && productType !== 'APPAREL') {
      setInputError('Choose whether this is a Food or Clothing product.');
      return;
    }
    if (!notes.trim()) {
      setInputError('Add a few notes about the product so the AI knows what it is.');
      return;
    }
    if (photosRef.current.length === 0) {
      setInputError('Add at least one product photo.');
      return;
    }
    if (!token) {
      setError('Your session has expired. Please sign in again to continue.');
      return;
    }
    setInputError('');

    busyRef.current = true;
    timedOutRef.current = false;
    const controller = new AbortController();
    controllerRef.current = controller;
    let timeout: ReturnType<typeof setTimeout> | null = null;
    setStep('working');
    setPhase('upload');

    try {
      const mediaAssetIds = await uploadPhotos(controller.signal);

      setPhase('generate');
      timeout = setTimeout(() => {
        timedOutRef.current = true;
        controller.abort();
      }, GENERATE_TIMEOUT_MS);
      const response = await adminProductAiDraftService.generate(
        { mediaAssetIds, notes: notes.trim(), productType, provider },
        token,
        controller.signal,
      );

      if (!response || typeof response !== 'object' || Array.isArray(response)) {
        throw new Error('The AI service returned an invalid response. Please try again.');
      }
      const built = buildDraftSuggestions(response, productType, categories);
      if (built.suggestions.length === 0) {
        throw new Error(
          built.warnings.length
            ? `The AI could not suggest any product details. ${built.warnings.join(' ')}`
            : 'The AI could not suggest any product details. Add clearer photos or more detailed notes and try again.',
        );
      }
      setDraft(built);
      setRows(built.suggestions.map((suggestion) => ({ suggestion, value: suggestion.value, accepted: true })));
      setStep('review');
    } catch (generateError: unknown) {
      setStep('input');
      if (isAbort(generateError) || controller.signal.aborted) {
        setError(timedOutRef.current
          ? 'The AI took too long to respond. Your photos are uploaded, so trying again will not upload them again.'
          : '');
        return;
      }
      setError(describeGenerateError(generateError));
    } finally {
      if (timeout) clearTimeout(timeout);
      controllerRef.current = null;
      busyRef.current = false;
    }
  };

  const describeGenerateError = (generateError: unknown): string => {
    const status = apiStatus(generateError);
    const backend = backendMessage(generateError);
    switch (status) {
      case 401:
        return 'Your session has expired. Please sign in again to continue.';
      case 403:
        return 'AI drafting requires an ADMIN or SUPER_ADMIN account.';
      case 404:
        // A media asset vanished: upload every photo again on the next try.
        setPhotos((current) => current.map((p) => ({ ...p, status: 'pending', assetId: undefined, progress: 0 })));
        return 'A photo could not be found in the media library. Try again and the photos will be uploaded again.';
      case 422:
        // MEDIA_NOT_READY: re-check the uploaded assets before the next try.
        setPhotos((current) => current.map((p) => (p.assetId ? { ...p, status: 'unverified' } : p)));
        return 'Some photos are still being processed. Wait a moment, then try again.';
      case 429:
        return backend ?? 'The daily AI draft limit has been used up, or the AI service is busy. Try again later.';
      case 503:
        return backend ?? 'AI drafting is not available right now. Try again later or fill in the form manually.';
      case 400:
        return backend ?? 'The AI could not read these photos. Try different photos or fewer of them.';
      default:
        break;
    }
    if (generateError instanceof TypeError) {
      return 'Could not reach the server. Check your connection and try again.';
    }
    return toAdminError(generateError, 'AI generation failed. Please try again.', 'Product').message;
  };

  const cancelGeneration = () => {
    controllerRef.current?.abort();
  };

  const startOver = () => {
    setDraft(null);
    setRows([]);
    setStep('input');
    setError('');
  };

  const acceptedRows = rows.filter((row) => row.accepted && !isEmptySuggestionValue(row.value));
  const conflicts = acceptedRows.filter((row) => wouldOverwrite(currentForm, { ...row.suggestion, value: row.value }));

  const applyRows = (selected: ReviewRow[]) => {
    const values = suggestionsToFormValues(selected.map((row) => ({ ...row.suggestion, value: row.value })));
    // A value the admin edited here is theirs, no longer a guess or a label reading.
    const sources: AiDraftContext['sources'] = {};
    for (const { suggestion, value } of selected) {
      if (suggestion.source && sameValue(value, suggestion.value)) sources[suggestion.key] = { source: suggestion.source, value };
    }
    onApply(values, selected.length, {
      compliance: draft?.compliance ?? [],
      sources,
      variants: draft?.variants ?? [],
      weightsEstimated: draft?.weightsEstimated ?? false,
    });
    // Next time the dialog opens, start from the inputs (uploaded photos are kept).
    setDraft(null);
    setRows([]);
    setStep('input');
  };

  const handleApply = () => {
    if (acceptedRows.length === 0) return;
    if (conflicts.length > 0) {
      setStep('confirm');
      return;
    }
    applyRows(acceptedRows);
  };

  const groupedRows = useMemo(() => {
    const groups = new Map<SuggestionGroup, Array<{ row: ReviewRow; index: number }>>();
    rows.forEach((row, index) => {
      const list = groups.get(row.suggestion.group) ?? [];
      list.push({ row, index });
      groups.set(row.suggestion.group, list);
    });
    return GROUP_ORDER.filter((g) => groups.has(g)).map((g) => ({ group: g, items: groups.get(g)! }));
  }, [rows]);

  const updateRow = (index: number, patch: Partial<ReviewRow>) => {
    setRows((current) => current.map((row, i) => (i === index ? { ...row, ...patch } : row)));
  };

  if (!open) return null;

  const uploadedCount = photos.filter((p) => p.status === 'ready').length;
  const showFoodHint = productType === 'FOOD';

  return (
    // .modal-backdrop + [data-modal-close] hook into AdminOverlayManager (Escape, scroll lock, focus).
    <div
      className={`modal-backdrop ${styles.backdrop}`}
      onClick={(event) => {
        // Rendered inside the product modal: never let clicks reach its backdrop.
        event.stopPropagation();
        requestClose();
      }}
    >
      <div
        className={styles.dialog}
        role="dialog"
        aria-modal="true"
        aria-labelledby="ai-draft-title"
        onClick={(event) => event.stopPropagation()}
      >
        <header className={styles.header}>
          <div className={styles.headerTitle}>
            <span className={styles.headerIcon} aria-hidden="true"><Sparkles size={17} /></span>
            <div>
              <h3 id="ai-draft-title">Fill with AI</h3>
              <p>
                {step === 'review' || step === 'confirm'
                  ? 'Review the suggestions. Nothing is saved until you click Save changes.'
                  : 'Upload photos and notes; AI suggests product details for you to review.'}
              </p>
            </div>
          </div>
          <button
            data-modal-close
            type="button"
            className={styles.close}
            onClick={requestClose}
            disabled={working}
            aria-label="Close AI draft"
          >
            <X size={16} />
          </button>
        </header>

        <div className={styles.body}>
          {(step === 'input' || step === 'working') && (
            <>
              {error && (
                <div className={`${styles.alert} ${styles.alertError}`} role="alert">
                  <AlertCircle size={16} aria-hidden="true" />
                  <span>{error}</span>
                </div>
              )}

              <fieldset className={styles.section} disabled={working}>
                <legend>Product type *</legend>
                <div className={styles.typeGrid}>
                  {([
                    { value: 'FOOD' as const, label: 'Food', description: 'Food and grocery products' },
                    { value: 'APPAREL' as const, label: 'Clothing', description: 'Clothing and apparel products' },
                  ]).map((option) => (
                    <button
                      key={option.value}
                      type="button"
                      className={`${styles.typeOption} ${productType === option.value ? styles.typeSelected : ''}`}
                      aria-pressed={productType === option.value}
                      onClick={() => { setProductType(option.value); setInputError(''); }}
                    >
                      <strong>{option.label}</strong>
                      <span>{option.description}</span>
                      {productType === option.value && <CheckCircle2 size={16} className={styles.typeCheck} aria-hidden="true" />}
                    </button>
                  ))}
                </div>
              </fieldset>

              <fieldset className={styles.section} disabled={working}>
                <legend>
                  Product photos *
                  <span className={styles.legendHint}>{photos.length}/{MAX_PHOTOS} · JPEG, PNG or WebP up to 5 MB</span>
                </legend>
                {showFoodHint && (
                  <div className={`${styles.alert} ${styles.alertInfo}`}>
                    <Tag size={16} aria-hidden="true" />
                    <span>
                      <strong>Include a clear photo of the packaging label.</strong> The AI reads ingredients,
                      allergens and nutrition facts only from what is printed on the pack.
                    </span>
                  </div>
                )}
                <div className={styles.photoGrid}>
                  {photos.map((photo, index) => (
                    <div key={photo.id} className={`${styles.photo} ${photo.status === 'error' ? styles.photoError : ''}`}>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={photo.previewUrl} alt={`Product photo ${index + 1}`} />
                      {!working && (
                        <button
                          type="button"
                          className={styles.photoRemove}
                          onClick={() => removePhoto(photo.id)}
                          aria-label={`Remove photo ${index + 1}`}
                        >
                          <X size={13} />
                        </button>
                      )}
                      <PhotoStatusBadge photo={photo} />
                      {(photo.status === 'uploading' || photo.status === 'processing') && (
                        <span className={styles.progress} aria-hidden="true">
                          <span style={{ width: `${photo.status === 'processing' ? 100 : photo.progress}%` }} />
                        </span>
                      )}
                      {photo.error && <span className={styles.photoErrorText} title={photo.error}>{photo.error}</span>}
                    </div>
                  ))}
                  {photos.length < MAX_PHOTOS && (
                    <button
                      type="button"
                      className={`${styles.dropzone} ${dragOver ? styles.dropzoneActive : ''}`}
                      onClick={() => fileInputRef.current?.click()}
                      onDragOver={(event) => { event.preventDefault(); setDragOver(true); }}
                      onDragLeave={() => setDragOver(false)}
                      onDrop={(event) => {
                        event.preventDefault();
                        setDragOver(false);
                        if (!working) addFiles(event.dataTransfer.files);
                      }}
                    >
                      <ImagePlus size={20} aria-hidden="true" />
                      <span>{photos.length ? 'Add more' : 'Add photos'}</span>
                    </button>
                  )}
                </div>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept={ACCEPTED_TYPES.join(',')}
                  multiple
                  hidden
                  onChange={(event) => {
                    if (event.target.files) addFiles(event.target.files);
                    event.target.value = '';
                  }}
                />
              </fieldset>

              <fieldset className={styles.section} disabled={working}>
                <legend>Product notes *</legend>
                <textarea
                  className={styles.notes}
                  value={notes}
                  maxLength={MAX_NOTES}
                  rows={4}
                  onChange={(event) => { setNotes(event.target.value); setInputError(''); }}
                  placeholder={`e.g. ${NOTE_EXAMPLES[productType || 'FOOD']}`}
                />
                <div className={styles.notesMeta}>
                  <span>
                    {productType === 'APPAREL'
                      ? 'Mention fabric, colours, sizes, stitching and care.'
                      : 'Mention the product, region, pack size and anything not on the label.'}
                  </span>
                  <span>{notes.length}/{MAX_NOTES}</span>
                </div>
              </fieldset>

              <fieldset className={styles.section} disabled={working}>
                <legend><label htmlFor="ai-draft-provider">AI provider</label></legend>
                <select
                  id="ai-draft-provider"
                  className={`${styles.input} ${styles.providerSelect}`}
                  value={provider}
                  onChange={(event) => setProvider(event.target.value as ProductDraftProvider)}
                >
                  {providers.options.map((option) => (
                    <option key={option.value} value={option.value}>{option.label}</option>
                  ))}
                </select>
              </fieldset>

              {inputError && (
                <div className={`${styles.alert} ${styles.alertError}`} role="alert">
                  <AlertCircle size={16} aria-hidden="true" />
                  <span>{inputError}</span>
                </div>
              )}

              {working && (
                <div className={styles.progressPanel} role="status" aria-live="polite">
                  <div className={`${styles.stage} ${phase === 'upload' ? styles.stageActive : styles.stageDone}`}>
                    {phase === 'upload' ? <Loader2 size={16} className={styles.spin} /> : <CheckCircle2 size={16} />}
                    <div>
                      <strong>Uploading photos</strong>
                      <span>{uploadedCount} of {photos.length} uploaded</span>
                    </div>
                  </div>
                  <div className={`${styles.stage} ${phase === 'generate' ? styles.stageActive : ''}`}>
                    {phase === 'generate' ? <Loader2 size={16} className={styles.spin} /> : <Sparkles size={16} />}
                    <div>
                      <strong>Generating product details</strong>
                      <span>
                        {phase === 'generate'
                          ? `AI is analyzing your product photos and generating product details. This usually takes 10–40 seconds, sometimes up to 90. (${elapsed}s)`
                          : 'Waiting for photos to finish uploading'}
                      </span>
                    </div>
                  </div>
                </div>
              )}
            </>
          )}

          {step === 'review' && draft && (
            <ReviewPanel
              draft={draft}
              groupedRows={groupedRows}
              currentForm={currentForm}
              onUpdateRow={updateRow}
              onSelectAll={(accepted) => setRows((current) => current.map((row) => ({ ...row, accepted })))}
            />
          )}

          {step === 'confirm' && (
            <div className={styles.confirm}>
              <div className={`${styles.alert} ${styles.alertWarn}`} role="alert">
                <AlertTriangle size={16} aria-hidden="true" />
                <span>
                  {conflicts.length === 1 ? 'One field already has' : `${conflicts.length} fields already have`} a value
                  you entered. Replace {conflicts.length === 1 ? 'it' : 'them'} with the AI suggestion?
                </span>
              </div>
              <ul className={styles.conflictList}>
                {conflicts.map((row) => (
                  <li key={row.suggestion.key}>
                    <strong>{row.suggestion.label}</strong>
                    <span className={styles.conflictOld}>
                      Current: {displayValue(row.suggestion, currentValueOf(currentForm, row.suggestion.key)) || '—'}
                    </span>
                    <span className={styles.conflictNew}>AI: {displayValue(row.suggestion, row.value)}</span>
                  </li>
                ))}
              </ul>
              {conflicts.some((row) => row.suggestion.key === 'productType') && (
                <p className={styles.muted}>
                  Changing the product type clears the details that belong only to the other type.
                </p>
              )}
            </div>
          )}
        </div>

        <footer className={styles.footer}>
          {(step === 'input' || step === 'working') && (
            <>
              <button type="button" className="btn ghost small" onClick={working ? cancelGeneration : requestClose}>
                {working ? 'Cancel' : 'Close'}
              </button>
              <button
                type="button"
                className={`btn primary small ${styles.generate}`}
                onClick={() => void generate()}
                disabled={working}
              >
                {working ? <Loader2 size={15} className={styles.spin} /> : error ? <RotateCcw size={15} /> : <Sparkles size={15} />}
                {working
                  ? phase === 'upload' ? 'Uploading…' : 'Generating…'
                  : error ? 'Try again' : 'Generate with AI'}
              </button>
            </>
          )}
          {step === 'review' && (
            <>
              <button type="button" className="btn ghost small" onClick={startOver}>
                <ArrowLeft size={15} /> Change inputs
              </button>
              <button
                type="button"
                className="btn primary small"
                onClick={handleApply}
                disabled={acceptedRows.length === 0}
              >
                <CheckCircle2 size={15} />
                Apply {acceptedRows.length} to product form
              </button>
            </>
          )}
          {step === 'confirm' && (
            <>
              <button type="button" className="btn ghost small" onClick={() => setStep('review')}>
                <ArrowLeft size={15} /> Back
              </button>
              <button
                type="button"
                className="btn ghost small"
                onClick={() => {
                  const keys = new Set<SuggestionKey>(conflicts.map((row) => row.suggestion.key));
                  applyRows(acceptedRows.filter((row) => !keys.has(row.suggestion.key)));
                }}
                disabled={acceptedRows.length === conflicts.length}
              >
                Keep my values
              </button>
              <button type="button" className="btn primary small" onClick={() => applyRows(acceptedRows)}>
                Replace and apply
              </button>
            </>
          )}
        </footer>
      </div>
    </div>
  );
}

function PhotoStatusBadge({ photo }: { photo: DraftPhoto }) {
  const label: Record<PhotoStatus, string | null> = {
    pending: null,
    uploading: `${photo.progress}%`,
    processing: 'Processing',
    ready: 'Uploaded',
    unverified: 'Uploaded',
    error: 'Failed',
  };
  const text = label[photo.status];
  if (!text) return null;
  return (
    <span className={`${styles.photoBadge} ${styles[`badge-${photo.status}`] ?? ''}`}>
      {photo.status === 'uploading' || photo.status === 'processing'
        ? <Loader2 size={11} className={styles.spin} />
        : photo.status === 'error'
          ? <AlertCircle size={11} />
          : <Upload size={11} />}
      {text}
    </span>
  );
}

function ReviewPanel({
  draft,
  groupedRows,
  currentForm,
  onUpdateRow,
  onSelectAll,
}: {
  draft: BuiltDraft;
  groupedRows: Array<{ group: SuggestionGroup; items: Array<{ row: ReviewRow; index: number }> }>;
  currentForm: AiDraftCurrentForm;
  onUpdateRow: (index: number, patch: Partial<ReviewRow>) => void;
  onSelectAll: (accepted: boolean) => void;
}) {
  const total = groupedRows.reduce((sum, g) => sum + g.items.length, 0);
  const selected = groupedRows.reduce((sum, g) => sum + g.items.filter((i) => i.row.accepted).length, 0);

  return (
    <div className={styles.review}>
      <AiComplianceBox notes={draft.compliance} />
      <div className={`${styles.alert} ${styles.alertSuccess}`} role="status">
        <CheckCircle2 size={16} aria-hidden="true" />
        <span>
          {total} suggestion{total === 1 ? '' : 's'} generated
          {draft.generatedBy ? <span className={styles.muted}> · {draft.generatedBy}</span> : null}.
          Edit anything, untick what you don&apos;t want, then apply.
        </span>
      </div>

      {draft.warnings.length > 0 && (
        <div className={`${styles.alert} ${styles.alertWarn}`}>
          <AlertTriangle size={16} aria-hidden="true" />
          <div>
            <strong>Check before saving</strong>
            <ul>
              {draft.warnings.map((warning) => <li key={warning}>{warning}</li>)}
            </ul>
          </div>
        </div>
      )}

      <div className={styles.reviewToolbar}>
        <span>{selected} of {total} selected</span>
        <span className={styles.reviewToolbarActions}>
          <button type="button" onClick={() => onSelectAll(true)}>Select all</button>
          <button type="button" onClick={() => onSelectAll(false)}>Clear</button>
        </span>
      </div>

      {groupedRows.map(({ group, items }) => (
        <section key={group} className={styles.group}>
          <h4>{group}</h4>
          {items.map(({ row, index }) => {
            const overwrite = row.accepted && wouldOverwrite(currentForm, { ...row.suggestion, value: row.value });
            const inputId = `ai-draft-${row.suggestion.key}`;
            return (
              <div key={row.suggestion.key} className={`${styles.row} ${row.accepted ? '' : styles.rowIgnored}`}>
                <label className={styles.rowCheck}>
                  <input
                    type="checkbox"
                    checked={row.accepted}
                    onChange={(event) => onUpdateRow(index, { accepted: event.target.checked })}
                    aria-label={`Use suggested ${row.suggestion.label}`}
                  />
                </label>
                <div className={`${styles.rowMain} ${row.suggestion.source === 'ESTIMATE' && sameValue(row.value, row.suggestion.value) ? styles.estimate : ''}`}>
                  <label htmlFor={inputId} className={styles.rowLabel}>{row.suggestion.label}</label>
                  <SuggestionInput
                    id={inputId}
                    suggestion={row.suggestion}
                    value={row.value}
                    disabled={!row.accepted}
                    onChange={(value) => onUpdateRow(index, { value })}
                  />
                  {row.suggestion.source && sameValue(row.value, row.suggestion.value) && <AiSourceBadge source={row.suggestion.source} />}
                  {overwrite && (
                    <span className={styles.rowConflict}>
                      <Info size={12} aria-hidden="true" />
                      Replaces your current value: {displayValue(row.suggestion, currentValueOf(currentForm, row.suggestion.key)) || '—'}
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </section>
      ))}

      {draft.variants.length > 0 && (
        <section className={styles.group}>
          <h4>Suggested variants</h4>
          <p className={styles.muted}>
            After the product is saved, the variant form is filled with these and their estimated weights and box sizes.
            You add the SKU, price and stock:
          </p>
          <div className={styles.variantList}>
            {draft.variants.map((variant, index) => (
              <span key={`${variant.name}-${variant.size}-${variant.colour}-${index}`} className={styles.variantChip}>
                {variant.colourHex && <i style={{ background: variant.colourHex }} aria-hidden="true" />}
                {[variant.name, variant.size, variant.colour, variant.shippingWeightG ? `${variant.shippingWeightG} g packed` : ''].filter(Boolean).join(' · ')}
              </span>
            ))}
          </div>
        </section>
      )}

      <p className={styles.muted}>
        AI never fills selling price, cost, stock or expiry. Enter those yourself, and attach product images in
        the Images tab after saving.
      </p>
    </div>
  );
}

function SuggestionInput({
  id,
  suggestion,
  value,
  disabled,
  onChange,
}: {
  id: string;
  suggestion: DraftSuggestion;
  value: SuggestionValue;
  disabled: boolean;
  onChange: (value: SuggestionValue) => void;
}) {
  switch (suggestion.kind) {
    case 'textarea':
      return (
        <textarea
          id={id}
          className={styles.input}
          rows={suggestion.key === 'description' ? 4 : 2}
          value={value as string}
          disabled={disabled}
          onChange={(event) => onChange(event.target.value)}
        />
      );
    case 'integer':
      return (
        <input
          id={id}
          className={styles.input}
          type="number"
          min={0}
          step={1}
          inputMode="numeric"
          value={value as string}
          disabled={disabled}
          onChange={(event) => onChange(event.target.value.replace(/[^\d]/g, ''))}
        />
      );
    case 'boolean':
      return (
        <select
          id={id}
          className={styles.input}
          value={value ? 'yes' : 'no'}
          disabled={disabled}
          onChange={(event) => onChange(event.target.value === 'yes')}
        >
          <option value="yes">Yes</option>
          <option value="no">No</option>
        </select>
      );
    case 'select':
      return (
        <select
          id={id}
          className={styles.input}
          value={value as string}
          disabled={disabled}
          onChange={(event) => onChange(event.target.value)}
        >
          {(suggestion.options ?? []).map((option) => (
            <option key={option.value} value={option.value}>{option.label}</option>
          ))}
        </select>
      );
    case 'allergens': {
      const list = value as string[];
      return (
        <div id={id} className={styles.allergens} role="group" aria-label="Allergens">
          {ALLERGEN_OPTIONS.map((option) => {
            const checked = list.includes(option.value);
            return (
              <label key={option.value} className={`${styles.allergen} ${checked ? styles.allergenOn : ''}`}>
                <input
                  type="checkbox"
                  checked={checked}
                  disabled={disabled}
                  onChange={() => onChange(checked ? list.filter((a) => a !== option.value) : [...list, option.value])}
                />
                {option.label}
              </label>
            );
          })}
        </div>
      );
    }
    default:
      return (
        <input
          id={id}
          className={styles.input}
          value={value as string}
          disabled={disabled}
          onChange={(event) => onChange(event.target.value)}
        />
      );
  }
}
