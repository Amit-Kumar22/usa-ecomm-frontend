'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AlertCircle, ImagePlus, LoaderCircle, RefreshCw, Trash2 } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { errorMessage, errorStatus } from '../../lib/issues';
import { reviewService } from '../../services/review.service';
import type { CustomerReview, ReviewPhoto } from '../../types/review.types';
import ReviewStars from './ReviewStars';

const MAX_PHOTOS = 5;
const ACCEPTED_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
/** Same limit as other customer photo uploads; the server also refuses images that are too large. */
const MAX_PHOTO_BYTES = 5 * 1024 * 1024;

interface FormPhoto extends ReviewPhoto {
  key: string;
  previewUrl: string;
  status: 'loading' | 'ready' | 'uploading' | 'error';
  progress: number;
  file?: File;
  uploadError?: string;
}

interface ReviewFormProps {
  productId: string;
  productName: string;
  productImage?: string | null;
  review?: CustomerReview | null;
  onCancel?: () => void;
  onSuccess: (updated: boolean) => void;
}

function photoError(cause: unknown): string {
  const status = errorStatus(cause);
  if (status === 401) return 'Your session expired. Please sign in again.';
  if (status === 404) return 'This photo is no longer available.';
  return errorMessage(cause, 'Could not load this review photo.');
}

export default function ReviewForm({
  productId,
  productName,
  productImage,
  review = null,
  onCancel,
  onSuccess,
}: ReviewFormProps) {
  const { accessToken } = useAuth();
  const [rating, setRating] = useState(review?.rating ?? 0);
  const [title, setTitle] = useState(review?.title ?? '');
  const [body, setBody] = useState(review?.body ?? '');
  const [photos, setPhotos] = useState<FormPhoto[]>(() => (review?.photos ?? []).map((photo, index) => ({
    ...photo,
    key: `${photo.photoId}-${index}`,
    previewUrl: '',
    status: 'loading',
    progress: 0,
  })));
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  /** Blocks a second submit before the disabled button has rendered. */
  const submittingRef = useRef(false);
  const [previewUrl, setPreviewUrl] = useState('');
  const photosRef = useRef(photos);
  const nextId = useRef(0);
  const uploadControllers = useRef(new Map<string, AbortController>());

  const setPhotoState = useCallback((update: (current: FormPhoto[]) => FormPhoto[]) => {
    setPhotos((current) => {
      const next = update(current);
      photosRef.current = next;
      return next;
    });
  }, []);

  useEffect(() => {
    photosRef.current = photos;
  }, [photos]);

  useEffect(() => () => {
    uploadControllers.current.forEach((controller) => controller.abort());
    uploadControllers.current.clear();
    photosRef.current.forEach((photo) => {
      if (photo.previewUrl.startsWith('blob:')) URL.revokeObjectURL(photo.previewUrl);
    });
  }, []);

  useEffect(() => {
    if (!review || !accessToken) return;
    const controller = new AbortController();
    review.photos.forEach((photo) => {
      reviewService.getMyPhoto(photo.photoId, accessToken, controller.signal)
        .then((blob) => {
          if (controller.signal.aborted) return;
          const objectUrl = URL.createObjectURL(blob);
          setPhotoState((current) => current.map((entry) => entry.photoId === photo.photoId
            ? { ...entry, previewUrl: objectUrl, status: 'ready' }
            : entry));
        })
        .catch((cause: unknown) => {
          if (controller.signal.aborted) return;
          setPhotoState((current) => current.map((entry) => entry.photoId === photo.photoId
            ? { ...entry, status: 'ready', uploadError: photoError(cause) }
            : entry));
        });
    });
    return () => controller.abort();
  }, [accessToken, review, setPhotoState]);

  const uploadPhoto = useCallback(async (key: string, file: File) => {
    if (!accessToken) {
      setPhotoState((current) => current.map((photo) => photo.key === key
        ? { ...photo, status: 'error', uploadError: 'Please sign in again to upload photos.' }
        : photo));
      return;
    }
    setPhotoState((current) => current.map((photo) => photo.key === key
      ? { ...photo, status: 'uploading', progress: 0, uploadError: undefined }
      : photo));
    const controller = new AbortController();
    uploadControllers.current.set(key, controller);
    try {
      const uploaded = await reviewService.uploadPhoto(file, accessToken, (loaded, total) => {
        const progress = total > 0 ? Math.min(100, Math.round((loaded / total) * 100)) : 0;
        setPhotoState((current) => current.map((photo) => photo.key === key
          ? { ...photo, progress }
          : photo));
      }, controller.signal);
      setPhotoState((current) => current.map((photo) => photo.key === key
        ? { ...photo, photoId: uploaded.photoId, url: uploaded.url, status: 'ready', progress: 100, uploadError: undefined }
        : photo));
    } catch (cause: unknown) {
      if (!controller.signal.aborted) {
        setPhotoState((current) => current.map((photo) => photo.key === key
          ? { ...photo, status: 'error', uploadError: errorMessage(cause, 'Photo upload failed.') }
          : photo));
      }
    } finally {
      if (uploadControllers.current.get(key) === controller) uploadControllers.current.delete(key);
    }
  }, [accessToken, setPhotoState]);

  const selectPhotos = (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.currentTarget.files ?? []);
    event.currentTarget.value = '';
    if (!files.length) return;
    const additions: FormPhoto[] = [];
    const errors: string[] = [];
    let remaining = MAX_PHOTOS - photosRef.current.length;
    files.forEach((file) => {
      if (!ACCEPTED_TYPES.has(file.type)) {
        errors.push(`${file.name}: choose a JPEG, PNG, or WebP image.`);
      } else if (file.size > MAX_PHOTO_BYTES) {
        errors.push(`${file.name}: photos must be 5 MB or smaller.`);
      } else if (remaining <= 0) {
        errors.push(`You can attach up to ${MAX_PHOTOS} photos.`);
      } else {
        remaining -= 1;
        const key = `new-photo-${Date.now()}-${nextId.current++}`;
        additions.push({
          photoId: '',
          key,
          previewUrl: URL.createObjectURL(file),
          status: 'uploading',
          progress: 0,
          file,
        });
      }
    });
    if (errors.length) setFormError(errors.join(' '));
    else setFormError('');
    if (!additions.length) return;
    setPhotoState((current) => [...current, ...additions]);
    additions.forEach((photo) => {
      if (photo.file) void uploadPhoto(photo.key, photo.file);
    });
  };

  const removePhoto = (key: string) => {
    uploadControllers.current.get(key)?.abort();
    uploadControllers.current.delete(key);
    const photo = photosRef.current.find((entry) => entry.key === key);
    if (photo?.previewUrl.startsWith('blob:')) URL.revokeObjectURL(photo.previewUrl);
    setPhotoState((current) => current.filter((entry) => entry.key !== key));
  };

  const retryUpload = (photo: FormPhoto) => {
    if (photo.file) void uploadPhoto(photo.key, photo.file);
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (submittingRef.current) return;
    setFormError('');
    if (!accessToken) {
      setFormError('Please sign in again before submitting your review.');
      return;
    }
    if (rating < 1 || rating > 5) {
      setFormError('Choose a star rating from 1 to 5.');
      return;
    }
    if (!title.trim() || title.trim().length > 120) {
      setFormError('Enter a review title of up to 120 characters.');
      return;
    }
    if (!body.trim() || body.trim().length > 4000) {
      setFormError('Enter a review description of up to 4,000 characters.');
      return;
    }
    if (photos.length > MAX_PHOTOS || photos.some((photo) => photo.status === 'uploading' || photo.status === 'error' || !photo.photoId)) {
      setFormError('Wait for each photo to finish uploading, or remove any failed photo.');
      return;
    }
    submittingRef.current = true;
    setSaving(true);
    try {
      const payload = {
        body: body.trim(),
        photoIds: photos.map((photo) => photo.photoId),
        productId,
        rating,
        title: title.trim(),
      };
      if (review) await reviewService.updateReview(review.reviewId, payload, accessToken);
      else await reviewService.createReview(payload, accessToken);
      onSuccess(Boolean(review));
    } catch (cause: unknown) {
      if (errorStatus(cause) === 401) setFormError('Your session expired. Please sign in again.');
      else setFormError(errorMessage(cause, 'Unable to submit your review.'));
    } finally {
      submittingRef.current = false;
      setSaving(false);
    }
  };

  const pendingUploads = photos.some((photo) => photo.status === 'uploading');
  return (
    <form className="review-form" onSubmit={(event) => void submit(event)} noValidate>
      <div className="reviewing-product">
        {productImage ? (
          <img src={productImage} alt="" />
        ) : (
          <span className="reviewing-product-placeholder"><ImagePlus size={19} /></span>
        )}
        <div>
          <small>{review ? 'Editing review' : 'Reviewing'}</small>
          <strong>{productName}</strong>
        </div>
      </div>

      <label className="review-form-label">Your rating</label>
      <div className="review-rating-control">
        <ReviewStars rating={rating} interactive onChange={setRating} label="Choose a rating" />
        <span>{rating ? ['Poor', 'Fair', 'Good', 'Very good', 'Excellent'][rating - 1] : 'Select a rating'}</span>
      </div>

      <label className="review-form-label" htmlFor="review-title">Title</label>
      <input
        id="review-title"
        className="review-form-input"
        value={title}
        onChange={(event) => setTitle(event.target.value)}
        maxLength={120}
        placeholder="Tastes like home"
        required
      />

      <label className="review-form-label" htmlFor="review-body">Your review</label>
      <textarea
        id="review-body"
        className="review-form-textarea"
        value={body}
        onChange={(event) => setBody(event.target.value)}
        maxLength={4000}
        placeholder="Share what you liked about the product…"
        rows={4}
        required
      />
      <div className="review-form-counter">{body.length}/4000</div>

      <div className="review-form-label-row">
        <span className="review-form-label">Photos</span>
        <span className="review-form-hint">{photos.length}/{MAX_PHOTOS} · JPEG, PNG, or WebP · up to 5 MB each</span>
      </div>
      <div className="review-upload-grid">
        {photos.map((photo) => (
          <div className={`review-upload-tile is-${photo.status}`} key={photo.key}>
            {photo.previewUrl ? (
              <button type="button" className="review-upload-preview" onClick={() => setPreviewUrl(photo.previewUrl)} aria-label="Preview selected photo">
                <img src={photo.previewUrl} alt="Selected review" />
              </button>
            ) : <LoaderCircle size={18} className="orders-spinning" />}
            {photo.status === 'uploading' && (
              <span className="review-upload-progress" aria-label={`Uploading ${photo.progress}%`}>
                <span style={{ width: `${photo.progress}%` }} />
              </span>
            )}
            {photo.uploadError && (
              <span className="review-upload-error" title={photo.uploadError}>
                <AlertCircle size={14} />
              </span>
            )}
            <div className="review-upload-actions">
              {photo.status === 'error' && photo.file && (
                <button type="button" onClick={() => retryUpload(photo)} aria-label="Retry photo upload">
                  <RefreshCw size={13} />
                </button>
              )}
              <button type="button" onClick={() => removePhoto(photo.key)} aria-label="Remove photo">
                <Trash2 size={13} />
              </button>
            </div>
          </div>
        ))}
        {photos.length < MAX_PHOTOS && (
          <label className="review-upload-add">
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              multiple
              onChange={selectPhotos}
            />
            <ImagePlus size={17} />
            <span>+ Photo</span>
          </label>
        )}
      </div>
      <p className="review-upload-status" aria-live="polite">
        {pendingUploads ? `Uploading ${photos.filter((photo) => photo.status === 'ready').length} of ${photos.length} photos…` : 'Photos will be attached to your review.'}
      </p>

      {formError && <p className="review-form-error" role="alert"><AlertCircle size={14} /> {formError}</p>}
      <div className="review-form-actions">
        {onCancel && <button className="btn outline" type="button" onClick={onCancel} disabled={saving}>Cancel</button>}
        <button className="btn primary review-submit-button" type="submit" disabled={saving || pendingUploads}>
          {saving ? <><LoaderCircle size={15} className="orders-spinning" /> Saving…</> : review ? 'Save review' : 'Submit review'}
        </button>
      </div>

      {previewUrl && (
        <div className="review-photo-lightbox" role="dialog" aria-modal="true" onClick={() => setPreviewUrl('')}>
          <button type="button" className="review-photo-lightbox-close" onClick={() => setPreviewUrl('')}>Close</button>
          <img src={previewUrl} alt="Photo preview" onClick={(event) => event.stopPropagation()} />
        </div>
      )}
    </form>
  );
}
