import type { BlogPostKind } from '../types/blog.types';

export const BLOG_PATH = '/blog';
/** One wide card, then twelve that fill the last row in both three and two columns. */
export const BLOG_PAGE_SIZE = 13;

/** The listing's address bar state. `page` counts from 1 here; the API counts from 0. */
export interface BlogFilters {
  kind?: BlogPostKind;
  tag?: string;
  product?: string;
  page: number;
}

type SearchParams = Record<string, string | string[] | undefined>;

/** Reads the listing's filters; values the API would reject are ignored. */
export function parseBlogFilters(params: SearchParams): BlogFilters {
  const text = (key: string) => {
    const value = params[key];
    return ((Array.isArray(value) ? value[0] : value) ?? '').trim() || undefined;
  };
  const kind = text('kind')?.toUpperCase();
  const page = Number(text('page'));
  return {
    kind: kind === 'RECIPE' || kind === 'ARTICLE' ? kind : undefined,
    tag: text('tag'),
    product: text('product'),
    page: Number.isInteger(page) && page > 0 && page < 1_000_000 ? page : 1,
  };
}

export function blogListHref({ kind, tag, product, page = 1 }: Partial<BlogFilters> = {}): string {
  const query = new URLSearchParams();
  if (kind) query.set('kind', kind);
  if (tag) query.set('tag', tag);
  if (product) query.set('product', product);
  if (page > 1) query.set('page', String(page));
  const text = query.toString();
  return text ? `${BLOG_PATH}?${text}` : BLOG_PATH;
}

export const blogPostHref = (slug: string) => `${BLOG_PATH}/${encodeURIComponent(slug)}`;

export function formatBlogDate(iso?: string | null): string {
  const date = iso ? new Date(iso) : null;
  return date && !Number.isNaN(date.getTime())
    ? date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' })
    : '';
}

/** "1 hr 20 min"; empty when there is no time to show. */
export function formatMinutes(value?: number | null): string {
  if (!value || value <= 0) return '';
  const hours = Math.floor(value / 60);
  const rest = value % 60;
  return [hours ? `${hours} hr` : '', rest ? `${rest} min` : ''].filter(Boolean).join(' ');
}
