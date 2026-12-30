'use client';

import { useState } from 'react';
import Image from 'next/image';
import { BookOpen, ChefHat } from 'lucide-react';

interface BlogImageProps {
  src?: string | null;
  alt: string;
  sizes: string;
  recipe?: boolean;
  priority?: boolean;
  /** Show the whole picture when filling the frame would leave less than this share of it visible (true: 0.72). */
  avoidCrop?: boolean | number;
}

/**
 * A cover that fills its (fixed ratio) frame. Images on this site's own /media path are resized by
 * Next.js; covers may also be on any other host, and those load as they are, so the image
 * optimizer never has to be opened to every host. A missing or broken image shows an icon.
 */
export default function BlogImage({ src, alt, sizes, recipe = false, priority = false, avoidCrop = false }: BlogImageProps) {
  const url = src?.trim() ?? '';
  const [failed, setFailed] = useState('');
  const [whole, setWhole] = useState(false);
  // A resize can fail where the original still loads (an SVG, for example), so that is tried next.
  const local = url.startsWith('/') && !url.startsWith('//');
  const [direct, setDirect] = useState(!local);

  if (!url || failed === url) {
    const Icon = recipe ? ChefHat : BookOpen;
    return <span className="blog-image-fallback" aria-hidden="true"><Icon size={28} strokeWidth={1.4} /></span>;
  }
  return (
    <Image
      key={`${url}-${direct}`}
      src={url}
      alt={alt}
      fill
      sizes={sizes}
      priority={priority}
      unoptimized={direct}
      className={whole ? 'is-whole' : undefined}
      onLoad={avoidCrop ? ({ currentTarget: image }) => {
        const picture = image.naturalWidth / image.naturalHeight;
        const frame = image.clientWidth / image.clientHeight;
        setWhole(Math.min(picture / frame, frame / picture) < (avoidCrop === true ? 0.72 : avoidCrop));
      } : undefined}
      onError={() => (direct ? setFailed(url) : setDirect(true))}
    />
  );
}
