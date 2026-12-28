import type { PageResponse, ProductSummary } from './product.types';

export type BlogPostKind = 'ARTICLE' | 'RECIPE';

/** A post on a card (schema BlogPostSummary). */
export interface BlogPostSummary {
  publicId: string;
  slug: string;
  title: string;
  kind?: BlogPostKind | string;
  authorName?: string | null;
  coverImageUrl?: string | null;
  excerpt?: string | null;
  publishedAt?: string | null;
  tags?: string[] | null;
  /** Recipes: prep plus cook time. */
  totalMinutes?: number | null;
}

/** A published post (schema BlogPost). */
export interface BlogPost extends Omit<BlogPostSummary, 'totalMinutes'> {
  /** Markdown. */
  body?: string | null;
  cookMinutes?: number | null;
  prepMinutes?: number | null;
  servings?: number | null;
  ingredients?: string[] | null;
  /** Products from the post that are for sale, in order. */
  products?: ProductSummary[] | null;
  seoTitle?: string | null;
  seoDescription?: string | null;
  /** schema.org JSON-LD (Recipe or BlogPosting). */
  structuredData?: Record<string, unknown> | null;
  updatedAt?: string | null;
}

export type BlogPostPage = PageResponse<BlogPostSummary>;
