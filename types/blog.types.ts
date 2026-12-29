import type { PageResponse, ProductSummary } from './product.types';

export type BlogPostKind = 'ARTICLE' | 'RECIPE';
export type BlogPostStatus = 'DRAFT' | 'PUBLISHED';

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
  /** Admin responses; public lists only hold published posts. */
  status?: BlogPostStatus | string;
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

/** POST and PUT /api/v1/admin/blog/posts (schema BlogPostRequest). PUT replaces every field. */
export interface BlogPostRequest {
  title: string;
  /** Markdown. */
  body: string;
  kind: BlogPostKind;
  status: BlogPostStatus;
  /** Blank: made from the title on create, kept as it is on update. */
  slug: string;
  authorName: string;
  coverImageUrl: string;
  excerpt: string;
  seoTitle: string;
  seoDescription: string;
  tags: string[];
  /** Product publicIds, in display order. */
  productIds: string[];
  /** PUBLISHED only; may be in the future. Omitted: the first publish time, or now. */
  publishAt?: string;
  /** Recipes only; omitted for articles. */
  prepMinutes?: number;
  cookMinutes?: number;
  servings?: number;
  ingredients?: string[];
}

export interface BlogPostListParams {
  q?: string;
  kind?: BlogPostKind | '';
  status?: BlogPostStatus | '';
  page?: number;
  size?: number;
  sort?: string;
}

/** GET /api/v1/public/blog/posts */
export interface PublicBlogParams {
  kind?: BlogPostKind;
  tag?: string;
  /** Product slug: only posts that use this product. */
  product?: string;
  /** Zero-based. */
  page?: number;
  size?: number;
}
