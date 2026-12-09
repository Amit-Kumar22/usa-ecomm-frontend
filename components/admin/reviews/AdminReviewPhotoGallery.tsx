'use client';

import React, { useEffect, useState } from 'react';
import { AlertCircle, Image as ImageIcon, LoaderCircle, RefreshCw, X, ZoomIn } from 'lucide-react';
import { errorMessage, errorStatus } from '../../../lib/issues';
import { adminReviewService } from '../../../services/admin/admin-review.service';

interface ReviewPhotoState {
  status: 'loading' | 'ready' | 'error';
  url?: string;
  error?: string;
}

function photoError(cause: unknown): string {
  const status = errorStatus(cause);
  if (status === 401) return 'Your admin session expired. Sign in again to view this photo.';
  if (status === 403) return 'You do not have permission to view this photo.';
  if (status === 404) return 'This review photo is no longer available.';
  return errorMessage(cause, 'The review photo could not be loaded.');
}

export default function AdminReviewPhotoGallery({
  reviewId,
  photoIds,
  token,
}: {
  reviewId: string;
  photoIds: string[];
  token: string | null;
}) {
  const [photos, setPhotos] = useState<Record<string, ReviewPhotoState>>({});
  const [retryKey, setRetryKey] = useState(0);
  const [preview, setPreview] = useState<{ id: string; url: string; index: number } | null>(null);

  useEffect(() => {
    if (!photoIds.length) {
      setPhotos({});
      return;
    }
    if (!token) {
      setPhotos(Object.fromEntries(photoIds.map((id) => [
        id,
        { status: 'error' as const, error: 'Please sign in again to view review photos.' },
      ])));
      return;
    }

    const controller = new AbortController();
    let active = true;
    const objectUrls: string[] = [];
    setPhotos(Object.fromEntries(photoIds.map((id) => [id, { status: 'loading' as const }])));
    photoIds.forEach((photoId) => {
      adminReviewService.getPhoto(reviewId, photoId, token, controller.signal)
        .then((blob) => {
          if (!active) return;
          const url = URL.createObjectURL(blob);
          objectUrls.push(url);
          setPhotos((current) => ({ ...current, [photoId]: { status: 'ready', url } }));
        })
        .catch((cause: unknown) => {
          if (!active || controller.signal.aborted) return;
          setPhotos((current) => ({
            ...current,
            [photoId]: { status: 'error', error: photoError(cause) },
          }));
        });
    });

    return () => {
      active = false;
      controller.abort();
      objectUrls.forEach((url) => URL.revokeObjectURL(url));
    };
  }, [photoIds, reviewId, retryKey, token]);

  useEffect(() => {
    if (!preview) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setPreview(null);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [preview]);

  if (!photoIds.length) {
    return (
      <div className="admin-review-photo-empty">
        <ImageIcon size={16} /> No photos attached to this review.
      </div>
    );
  }

  return (
    <>
      <div className="admin-review-photo-grid">
        {photoIds.map((photoId, index) => {
          const photo = photos[photoId];
          if (!photo || photo.status === 'loading') {
            return (
              <span className="admin-review-photo-tile is-loading" key={photoId} aria-label={`Loading photo ${index + 1}`}>
                <LoaderCircle size={16} className="spin" />
              </span>
            );
          }
          if (photo.status === 'error' || !photo.url) {
            return (
              <span
                className="admin-review-photo-tile is-error"
                key={photoId}
                title={photo.error || 'Photo unavailable'}
                role="img"
                aria-label={photo.error || 'Photo unavailable'}
              >
                <AlertCircle size={16} />
              </span>
            );
          }
          return (
            <button
              className="admin-review-photo-tile"
              type="button"
              key={photoId}
              onClick={() => setPreview({ id: photoId, url: photo.url || '', index })}
              aria-label={`Preview review photo ${index + 1}`}
            >
              <img src={photo.url} alt={`Review photo ${index + 1}`} />
              <span><ZoomIn size={13} /></span>
            </button>
          );
        })}
        {Object.values(photos).some((photo) => photo.status === 'error') && (
          <button type="button" className="btn ghost small" onClick={() => setRetryKey((value) => value + 1)}>
            <RefreshCw size={13} /> Retry failed photos
          </button>
        )}
      </div>
      {preview && (
        <div className="admin-review-lightbox" role="presentation" onClick={() => setPreview(null)}>
          <div
            className="admin-review-lightbox-panel"
            role="dialog"
            aria-modal="true"
            aria-label={`Review photo ${preview.index + 1}`}
            onClick={(event) => event.stopPropagation()}
          >
            <header>
              <b>Photo {preview.index + 1} of {photoIds.length}</b>
              <button type="button" className="icon-btn" onClick={() => setPreview(null)} aria-label="Close preview">
                <X size={16} />
              </button>
            </header>
            <img src={preview.url} alt={`Expanded review photo ${preview.index + 1}`} />
          </div>
        </div>
      )}
    </>
  );
}
