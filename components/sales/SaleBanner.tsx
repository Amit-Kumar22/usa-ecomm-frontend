'use client';
/* eslint-disable @next/next/no-img-element */
import React, { useEffect, useRef, useState } from 'react';
import { Zap } from 'lucide-react';

/** The whole banner whatever its shape; a blurred copy fills the rest of the frame. An icon if it cannot load. */
export default function SaleBanner({ src, alt = '', lazy = false }: { src: string; alt?: string; lazy?: boolean }) {
  const [failed, setFailed] = useState(false);
  const img = useRef<HTMLImageElement>(null);

  // A server-rendered image can fail before React is listening for onError.
  useEffect(() => {
    const el = img.current;
    setFailed(Boolean(el?.complete && el.currentSrc && !el.naturalWidth));
  }, [src]);

  if (failed) return <span className="sale-card-media-empty"><Zap size={30} /></span>;
  const loading = lazy ? 'lazy' : 'eager';
  return (
    <>
      <img className="sale-banner-fill" src={src} alt="" aria-hidden="true" loading={loading} />
      <img ref={img} className="sale-banner-img" src={src} alt={alt} loading={loading} onError={() => setFailed(true)} />
    </>
  );
}
