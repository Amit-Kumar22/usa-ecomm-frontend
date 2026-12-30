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

/** What visitors see for each kind of post, and the list a post goes back to. */
export function blogKindInfo(kind?: string | null) {
  return kind === 'RECIPE'
    ? { recipe: true, label: 'Recipe', plural: 'Recipes', href: blogListHref({ kind: 'RECIPE' }) }
    : { recipe: false, label: 'Story', plural: 'Stories', href: blogListHref({ kind: 'ARTICLE' }) };
}

export const blogPostHref = (slug: string) => `${BLOG_PATH}/${encodeURIComponent(slug)}`;

export function formatBlogDate(iso?: string | null): string {
  const date = iso ? new Date(iso) : null;
  return date && !Number.isNaN(date.getTime())
    ? date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' })
    : '';
}

/** "3 min read", from the words in the post; empty for a post without text. */
export function readingTime(body?: string | null): string {
  const words = body?.trim() ? body.trim().split(/\s+/).length : 0;
  return words ? `${Math.max(1, Math.round(words / 200))} min read` : '';
}

/** Plain text: not a heading, list, quote, table, picture, HTML, rule or indented line. */
const isProse = (line: string) => /^[^\s#>|<!\-*+=`~\d]|^\*\*|^\d+(?![.)\d])/.test(line);

/**
 * Posts are often typed with one line break between paragraphs, which Markdown joins into one block.
 * A line that ends a sentence and is followed by another line of plain text becomes its own paragraph.
 */
export function splitParagraphs(body: string): string {
  const lines = body.replace(/\r\n?/g, '\n').split('\n');
  let code = false;
  return lines.map((line, index) => {
    if (/^\s*(```|~~~)/.test(line)) code = !code;
    const next = lines[index + 1];
    const ends = !code && isProse(line) && /[.!?:]["'”’)*_]*$/.test(line) && next !== undefined && isProse(next);
    return ends ? `${line}\n` : line;
  }).join('\n');
}

/** "1 hr 20 min"; empty when there is no time to show. */
export function formatMinutes(value?: number | null): string {
  if (!value || value <= 0) return '';
  const hours = Math.floor(value / 60);
  const rest = value % 60;
  return [hours ? `${hours} hr` : '', rest ? `${rest} min` : ''].filter(Boolean).join(' ');
}
