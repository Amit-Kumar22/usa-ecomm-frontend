'use client';

import React, { useEffect, useState } from 'react';
import { ImageOff, Image as ImageIcon, RefreshCw, X, ZoomIn } from 'lucide-react';
import { useOrderIssuePhotos } from '../../../hooks/use-order-issues';

interface OrderIssuePhotoGalleryProps {
  orderId?: string | null;
  photoIds?: string[] | null;
}

interface PreviewState {
  url: string;
  index: number;
}

export default function OrderIssuePhotoGallery({
  orderId,
  photoIds,
}: OrderIssuePhotoGalleryProps) {
  const { photos, reload } = useOrderIssuePhotos(orderId, photoIds);
  const [preview, setPreview] = useState<PreviewState | null>(null);
  const ids = photoIds ?? [];
  const photoKey = ids.join('|');

  useEffect(() => {
    setPreview(null);
  }, [photoKey]);

  useEffect(() => {
    if (!preview) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.stopPropagation();
      setPreview(null);
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [preview]);

  if (ids.length === 0) {
    return (
      <div className="order-issue-photo-empty">
        <ImageIcon size={18} />
        <span>No photos were attached to this report.</span>
      </div>
    );
  }

  return (
    <>
      <div className="order-issue-photo-grid">
        {ids.map((id, index) => {
          const photo = photos[id];
          if (!photo || photo.status === 'loading') {
            return (
              <div className="issue-photo-tile is-loading" key={id} aria-label={`Loading photo ${index + 1}`}>
                <span className="skeleton" style={{ width: '100%', height: '100%' }} />
              </div>
            );
          }

          if (photo.status === 'error' || !photo.url) {
            return (
              <div className="issue-photo-tile is-error" key={id} title={photo.error || 'Photo unavailable'}>
                <ImageOff size={20} />
                <b>Photo unavailable</b>
                <span>{photo.error || 'The image could not be loaded.'}</span>
                <button type="button" className="btn ghost small" onClick={reload}>
                  <RefreshCw size={12} /> Retry
                </button>
              </div>
            );
          }

          return (
            <button
              type="button"
              className="issue-photo-tile"
              key={id}
              onClick={() => setPreview({ url: photo.url as string, index })}
              title={`Inspect photo ${index + 1}`}
              aria-label={`Inspect issue photo ${index + 1}`}
            >
              <img src={photo.url} alt={`Issue photo ${index + 1}`} loading="lazy" />
              <span className="issue-photo-zoom"><ZoomIn size={16} /></span>
            </button>
          );
        })}
      </div>

      {preview && (
        <div className="issue-photo-preview" onClick={() => setPreview(null)}>
          <div
            className="issue-photo-preview-panel"
            onClick={(event) => event.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-label={`Issue photo ${preview.index + 1}`}
          >
            <div className="issue-photo-preview-head">
              <div>
                <span className="shipping-modal-eyebrow">Issue Photo</span>
                <b>Photo {preview.index + 1} of {ids.length}</b>
              </div>
              <button
                type="button"
                className="icon-btn"
                onClick={() => setPreview(null)}
                aria-label="Close photo preview"
              >
                <X size={17} />
              </button>
            </div>
            <div className="issue-photo-preview-image">
              <img src={preview.url} alt={`Issue photo ${preview.index + 1}`} />
            </div>
          </div>
        </div>
      )}
    </>
  );
}
