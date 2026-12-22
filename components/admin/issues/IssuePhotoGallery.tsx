'use client';

import React, { useEffect, useState } from 'react';
import { ImageOff, Image as ImageIcon, RefreshCw, X, ZoomIn } from 'lucide-react';
import { useIssuePhotos } from '../../../hooks/use-issues';

interface IssuePhotoGalleryProps {
  issueId?: string | null;
  photoIds?: string[] | null;
  compact?: boolean;
}

interface PreviewState {
  id: string;
  url: string;
  index: number;
}

export default function IssuePhotoGallery({
  issueId,
  photoIds,
  compact = false,
}: IssuePhotoGalleryProps) {
  const { photos, reload } = useIssuePhotos(issueId, photoIds);
  const [preview, setPreview] = useState<PreviewState | null>(null);
  /** Photos whose bytes arrived but could not be decoded; shown as "unavailable", never as a broken image. */
  const [undecodable, setUndecodable] = useState<Set<string>>(() => new Set());
  const ids = photoIds ?? [];
  const photoKey = ids.join('|');

  useEffect(() => {
    setPreview(null);
    setUndecodable(new Set());
  }, [photoKey]);

  const retry = () => {
    setUndecodable(new Set());
    reload();
  };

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
      <div className="issue-photo-empty">
        <span className="issue-photo-empty-icon"><ImageIcon size={20} /></span>
        <b>No customer photos attached</b>
        <span>Photos uploaded with this report will appear here.</span>
      </div>
    );
  }

  return (
    <>
      <div className={`issue-photo-grid ${compact ? 'is-compact' : ''}`}>
        {ids.map((id, index) => {
          const photo = photos[id];
          if (!photo || photo.status === 'loading') {
            return (
              <div className="issue-photo-tile is-loading" key={id} aria-label={`Loading photo ${index + 1}`}>
                <span className="skeleton" style={{ width: '100%', height: '100%' }} />
              </div>
            );
          }

          if (photo.status === 'error' || !photo.url || undecodable.has(id)) {
            const reason = photo.status === 'error' && photo.error ? photo.error : 'The image could not be loaded.';
            return (
              <div className="issue-photo-tile is-error" key={id} title={reason}>
                <ImageOff size={20} />
                <b>Photo unavailable</b>
                <span>{reason}</span>
                <button type="button" className="btn ghost small" onClick={retry}>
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
              onClick={() => setPreview({ id, url: photo.url as string, index })}
              title={`Inspect photo ${index + 1}`}
              aria-label={`Inspect customer photo ${index + 1}`}
            >
              <img
                src={photo.url}
                alt={`Customer issue photo ${index + 1}`}
                loading="lazy"
                onError={() => setUndecodable((current) => new Set(current).add(id))}
              />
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
            aria-label={`Customer photo ${preview.index + 1}`}
          >
            <div className="issue-photo-preview-head">
              <div>
                <span className="shipping-modal-eyebrow">Customer Photo</span>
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
              <img src={preview.url} alt={`Customer issue photo ${preview.index + 1}`} />
            </div>
          </div>
        </div>
      )}
    </>
  );
}
