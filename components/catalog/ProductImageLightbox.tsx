'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';

type LightboxImage = { publicId?: string; url: string; altText?: string | null };

/**
 * Full-size product photo viewer: the whole original image (object-fit: contain, never cropped),
 * arrows / swipe / keyboard (← → Esc) between images, a counter plus dots, and a close button.
 */
export default function ProductImageLightbox({
  images,
  index,
  open,
  label,
  onClose,
  onIndexChange,
}: {
  images: LightboxImage[];
  index: number;
  open: boolean;
  label: string;
  onClose: () => void;
  onIndexChange: (index: number) => void;
}) {
  const count = images.length;
  const closeRef = useRef<HTMLButtonElement>(null);
  const touchX = useRef<number | null>(null);
  const [mounted, setMounted] = useState(false);

  useEffect(() => setMounted(true), []);

  const go = useCallback(
    (next: number) => {
      if (count < 2) return;
      onIndexChange((next + count) % count);
    },
    [count, onIndexChange],
  );

  useEffect(() => {
    if (!open) return;
    const previousFocus = document.activeElement as HTMLElement | null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      else if (e.key === 'ArrowLeft') go(index - 1);
      else if (e.key === 'ArrowRight') go(index + 1);
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = previousOverflow;
      previousFocus?.focus?.();
    };
  }, [open, index, go, onClose]);

  if (!open || !mounted || !count) return null;
  const current = images[Math.min(index, count - 1)];

  return createPortal(
    <div
      className="pdp-lightbox"
      role="dialog"
      aria-modal="true"
      aria-label={`${label} images`}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      onTouchStart={(e) => {
        touchX.current = e.touches[0]?.clientX ?? null;
      }}
      onTouchEnd={(e) => {
        const start = touchX.current;
        touchX.current = null;
        const end = e.changedTouches[0]?.clientX;
        if (start == null || end == null || Math.abs(end - start) < 40) return;
        go(end < start ? index + 1 : index - 1);
      }}
    >
      <div className="pdp-lightbox-top">
        <span className="pdp-lightbox-count" aria-live="polite">
          {count > 1 ? `${index + 1} / ${count}` : ''}
        </span>
        <button ref={closeRef} type="button" className="pdp-lightbox-btn" onClick={onClose} aria-label="Close image viewer">
          <X size={22} />
        </button>
      </div>

      <figure className="pdp-lightbox-stage" onClick={(e) => e.target === e.currentTarget && onClose()}>
        <img key={current.url} src={current.url} alt={current.altText || label} />
      </figure>

      {count > 1 && (
        <>
          <button type="button" className="pdp-lightbox-btn pdp-lightbox-prev" onClick={() => go(index - 1)} aria-label="Previous image">
            <ChevronLeft size={26} />
          </button>
          <button type="button" className="pdp-lightbox-btn pdp-lightbox-next" onClick={() => go(index + 1)} aria-label="Next image">
            <ChevronRight size={26} />
          </button>
          <div className="pdp-lightbox-dots">
            {images.map((img, i) => (
              <button
                key={img.publicId || i}
                type="button"
                className={i === index ? 'active' : undefined}
                onClick={() => onIndexChange(i)}
                aria-label={`Show image ${i + 1}`}
                aria-current={i === index ? 'true' : undefined}
              />
            ))}
          </div>
        </>
      )}
    </div>,
    document.body,
  );
}
