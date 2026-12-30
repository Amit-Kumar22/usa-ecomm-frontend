import type { Metadata } from 'next';

export const SITE_NAME = 'SanskarVirasat';

const DESCRIPTION_MAX = 160;

function toOrigin(value: string | undefined): string | null {
  const text = value?.trim();
  if (!text) return null;
  try {
    return new URL(/^https?:\/\//i.test(text) ? text : `https://${text}`).origin;
  } catch {
    return null;
  }
}

/**
 * The storefront's own public address: SITE_URL, else the production domain Vercel provides.
 * Null when neither is known, so a page never claims a wrong canonical address.
 */
export function siteOrigin(): string | null {
  return toOrigin(process.env.SITE_URL)
    ?? toOrigin(process.env.VERCEL_PROJECT_PRODUCTION_URL)
    ?? (process.env.NODE_ENV === 'development' ? 'http://localhost:3000' : null);
}

/** A storefront path (or an already absolute URL) as a full URL. */
export function absoluteUrl(pathOrUrl?: string | null): string | undefined {
  const value = pathOrUrl?.trim();
  if (!value) return undefined;
  if (/^https?:\/\//i.test(value)) return value;
  const origin = siteOrigin();
  return origin ? new URL(value, origin).href : undefined;
}

/** One line of plain text for a meta description, cut at a word. Markdown marks are dropped. */
export function metaDescription(...candidates: (string | null | undefined)[]): string | undefined {
  for (const candidate of candidates) {
    const text = (candidate ?? '')
      .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
      .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
      .replace(/<[^>]*>/g, ' ')
      .replace(/^\s{0,3}(?:#{1,6}|>|[-*+]|\d{1,2}[.)])\s+/gm, '')
      .replace(/[*`|•]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    if (!text) continue;
    if (text.length <= DESCRIPTION_MAX) return text;
    const cut = text.slice(0, DESCRIPTION_MAX - 1);
    const space = cut.lastIndexOf(' ');
    return `${(space > 80 ? cut.slice(0, space) : cut).replace(/[\s,;:.–-]+$/, '')}…`;
  }
  return undefined;
}

interface PageSeo {
  title: string;
  description?: string;
  /** The page's own storefront path, e.g. /products/gaya-thekua. */
  path: string;
  image?: string | null;
  imageAlt?: string | null;
  article?: { publishedTime?: string | null; modifiedTime?: string | null; author?: string | null };
}

/** Title, description, canonical address, Open Graph and Twitter card for one storefront page. */
export function pageMetadata({ title, description, path, image, imageAlt, article }: PageSeo): Metadata {
  const url = absoluteUrl(path);
  const imageUrl = absoluteUrl(image);
  const shared = {
    title,
    description,
    url,
    siteName: SITE_NAME,
    images: imageUrl ? [{ url: imageUrl, alt: imageAlt || title }] : undefined,
  };
  return {
    title,
    description,
    alternates: url ? { canonical: url } : undefined,
    openGraph: article
      ? {
        ...shared,
        type: 'article',
        publishedTime: article.publishedTime || undefined,
        modifiedTime: article.modifiedTime || undefined,
        authors: article.author ? [article.author] : undefined,
      }
      : { ...shared, type: 'website' },
    twitter: {
      card: imageUrl ? 'summary_large_image' : 'summary',
      title,
      description,
      images: imageUrl ? [imageUrl] : undefined,
    },
  };
}
