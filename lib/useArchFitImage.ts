'use client';

import { useCallback, useEffect, useLayoutEffect, useRef } from 'react';

/**
 * Shows the whole image inside a box with rounded / arched top corners.
 *
 * `object-fit: contain` alone keeps the full image inside the box's rectangle,
 * but the box's arched corners still clip the image's top corners. This hook
 * measures the box's own top-corner radii and sizes the image to the largest
 * rectangle (at the image's natural aspect ratio) that fits inside the shape,
 * sitting on the box's flat bottom edge. Nothing is cropped or stretched, and the
 * box's shape is left exactly as designed.
 *
 * CSS should already give the image `object-fit: contain` as a fallback for the
 * moment before JS runs; the inline size set here then takes over.
 */
export function useArchFitImage<B extends HTMLElement = HTMLDivElement>(options: { gap?: number } = {}) {
  const gap = options.gap ?? 6;
  const boxRef = useRef<B | null>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);

  const fit = useCallback(() => {
    const box = boxRef.current;
    const img = imgRef.current;
    if (!box || !img || !img.naturalWidth || !img.naturalHeight) return;

    // The shape may be drawn by the frame itself or by its ::before layer (used
    // when the frame must not clip overlay buttons such as the wishlist heart).
    let style = getComputedStyle(box);
    if (!hasRadius(style)) {
      const before = getComputedStyle(box, '::before');
      if (before.content && before.content !== 'none' && hasRadius(before)) style = before;
    }
    const width = box.clientWidth;
    const height = box.clientHeight;
    if (width < 8 || height < 8) return;

    const [rxL, ryL] = cornerRadii(style.borderTopLeftRadius, width, height);
    const [rxR, ryR] = cornerRadii(style.borderTopRightRadius, width, height);
    const [, ryBL] = cornerRadii(style.borderBottomLeftRadius, width, height);
    const [, ryBR] = cornerRadii(style.borderBottomRightRadius, width, height);
    // Browsers scale every radius down by one factor when adjacent radii overlap.
    const scale = Math.min(
      1,
      rxL + rxR > 0 ? width / (rxL + rxR) : 1,
      ryL + ryBL > 0 ? height / (ryL + ryBL) : 1,
      ryR + ryBR > 0 ? height / (ryR + ryBR) : 1,
    );
    const rx = Math.max(rxL, rxR) * scale;
    const ry = Math.max(ryL, ryR) * scale;
    const bottomRadius = Math.max(ryBL, ryBR) * scale;

    const aspect = img.naturalWidth / img.naturalHeight;
    const bottomGap = Math.max(gap, bottomRadius * 0.3);
    const maxWidth = width - gap * 2;
    const maxHeight = height - gap - bottomGap;

    const fits = (w: number) => {
      const h = w / aspect;
      if (w > maxWidth + 0.01 || h > maxHeight + 0.01) return false;
      if (rx <= 0 || ry <= 0) return true;
      const xFromEdge = (width - w) / 2;
      const yFromTop = height - bottomGap - h;
      if (xFromEdge >= rx || yFromTop >= ry) return true;
      // The image's top corner must sit inside the corner ellipse, inset by `gap`.
      const ex = Math.max(rx - gap, 1);
      const ey = Math.max(ry - gap, 1);
      const dx = (xFromEdge - rx) / ex;
      const dy = (yFromTop - ry) / ey;
      return dx * dx + dy * dy <= 1;
    };

    let lo = 0;
    let hi = Math.min(maxWidth, maxHeight * aspect);
    if (fits(hi)) lo = hi;
    else {
      for (let i = 0; i < 24; i += 1) {
        const mid = (lo + hi) / 2;
        if (fits(mid)) lo = mid;
        else hi = mid;
      }
    }

    const w = Math.floor(lo);
    const h = Math.floor(lo / aspect);
    // Arched frames: sit the photo on the flat bottom edge. Plain (barely rounded)
    // frames: centre it.
    const arched = ry > height * 0.2;
    const top = arched ? height - bottomGap - h : (height - h) / 2;
    Object.assign(img.style, {
      position: 'absolute',
      left: `${Math.round((width - w) / 2)}px`,
      top: `${Math.round(top)}px`,
      width: `${w}px`,
      height: `${h}px`,
      maxWidth: 'none',
      maxHeight: 'none',
      margin: '0',
      padding: '0',
      objectFit: 'contain',
      borderRadius: '0',
    });
    img.dataset.archFit = 'ready';
  }, [gap]);

  useIsomorphicLayoutEffect(() => {
    const box = boxRef.current;
    const img = imgRef.current;
    if (!box || !img) return;
    if (img.complete) fit();
    img.addEventListener('load', fit);
    const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => fit()) : null;
    observer?.observe(box);
    return () => {
      img.removeEventListener('load', fit);
      observer?.disconnect();
    };
  });

  return { boxRef, imgRef, refit: fit };
}

const useIsomorphicLayoutEffect = typeof window !== 'undefined' ? useLayoutEffect : useEffect;

function hasRadius(style: CSSStyleDeclaration) {
  return [style.borderTopLeftRadius, style.borderTopRightRadius].some((v) => parseFloat(v || '0') > 0);
}

/** Resolves one computed corner radius ("12px", "50%", "999px 40px", …) to [horizontal, vertical] px. */
function cornerRadii(value: string, width: number, height: number): [number, number] {
  const parts = (value || '0').trim().split(/\s+/);
  const resolve = (part: string | undefined, basis: number) => {
    if (!part) return 0;
    const n = parseFloat(part);
    if (!Number.isFinite(n)) return 0;
    return part.endsWith('%') ? (n / 100) * basis : n;
  };
  const horizontal = resolve(parts[0], width);
  const vertical = parts.length > 1 ? resolve(parts[1], height) : (parts[0]?.endsWith('%') ? resolve(parts[0], height) : horizontal);
  return [horizontal, vertical];
}
