'use client';

import React, { useEffect, useState } from 'react';
import { AlertCircle, LoaderCircle } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { buildUrl } from '../../lib/api';
import { errorMessage, errorStatus } from '../../lib/issues';
import { reviewService } from '../../services/review.service';
import type { ReviewPhoto } from '../../types/review.types';

interface ReviewPhotoTileProps {
  photo: ReviewPhoto;
  privatePhoto?: boolean;
  onOpen: (src: string) => void;
}

function ReviewPhotoTile({ photo, privatePhoto = false, onOpen }: ReviewPhotoTileProps) {
  const { accessToken } = useAuth();
  const [src, setSrc] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!privatePhoto) {
      setSrc(buildUrl(photo.url || `/api/v1/public/review-photos/${encodeURIComponent(photo.photoId)}`));
      setError('');
      return;
    }
    if (!accessToken) {
      setError('Sign in again to view this photo.');
      return;
    }

    const controller = new AbortController();
    let active = true;
    let objectUrl = '';
    reviewService.getMyPhoto(photo.photoId, accessToken, controller.signal)
      .then((blob) => {
        if (!active) return;
        objectUrl = URL.createObjectURL(blob);
        setSrc(objectUrl);
        setError('');
      })
      .catch((cause: unknown) => {
        if (!active || controller.signal.aborted) return;
        const status = errorStatus(cause);
        setError(status === 401
          ? 'Your session expired. Sign in again to view this photo.'
          : status === 404
            ? 'This photo is no longer available.'
            : errorMessage(cause, 'This photo is unavailable.'));
      });

    return () => {
      active = false;
      controller.abort();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [accessToken, photo.photoId, photo.url, privatePhoto]);

  if (error) {
    return (
      <span className="review-photo-tile is-error" title={error} role="img" aria-label={error}>
        <AlertCircle size={16} />
      </span>
    );
  }
  if (!src) {
    return (
      <span className="review-photo-tile is-loading" aria-label="Loading review photo">
        <LoaderCircle size={16} className="orders-spinning" />
      </span>
    );
  }
  return (
    <button
      className="review-photo-tile"
      type="button"
      onClick={() => onOpen(src)}
      aria-label="Preview review photo"
    >
      <img src={src} alt="Customer review" />
    </button>
  );
}

export default function ReviewPhotoGallery({
  photos,
  privatePhotos = false,
}: {
  photos: ReviewPhoto[];
  privatePhotos?: boolean;
}) {
  const [lightboxSrc, setLightboxSrc] = useState('');

  useEffect(() => {
    if (!lightboxSrc) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setLightboxSrc('');
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [lightboxSrc]);

  if (!photos.length) return null;
  return (
    <>
      <div className="review-photo-gallery">
        {photos.map((photo) => (
          <ReviewPhotoTile
            key={photo.photoId}
            photo={photo}
            privatePhoto={privatePhotos}
            onOpen={setLightboxSrc}
          />
        ))}
      </div>
      {lightboxSrc && (
        <div
          className="review-photo-lightbox"
          role="dialog"
          aria-modal="true"
          aria-label="Review photo preview"
          onClick={() => setLightboxSrc('')}
        >
          <button type="button" className="review-photo-lightbox-close" onClick={() => setLightboxSrc('')}>
            Close
          </button>
          <img src={lightboxSrc} alt="Expanded customer review" onClick={(event) => event.stopPropagation()} />
        </div>
      )}
    </>
  );
}
