import { COMBO_SLUG_PATTERN, isoToLocalInput, localInputToIso } from './admin-combos';
import type { BlogPost, BlogPostKind, BlogPostRequest, BlogPostStatus, BlogPostSummary } from '../types/blog.types';
import type { Money } from '../types/category.types';

/** BlogPostRequest limits from the backend schema. */
export const BLOG_LIMITS = {
  title: 160,
  slug: 80,
  authorName: 80,
  excerpt: 300,
  body: 200000,
  coverImageUrl: 500,
  seoTitle: 70,
  seoDescription: 170,
  tags: 10,
  tag: 30,
  products: 12,
  ingredients: 60,
  ingredient: 200,
  minutes: 1440,
  servings: 100,
} as const;

export const DEFAULT_BLOG_SORT = 'updatedAt,DESC';

export const BLOG_SORT_OPTIONS: { value: string; label: string }[] = [
  { value: 'updatedAt,DESC', label: 'Updated (newest)' },
  { value: 'updatedAt,ASC', label: 'Updated (oldest)' },
  { value: 'publishedAt,DESC', label: 'Published (newest)' },
  { value: 'publishedAt,ASC', label: 'Published (oldest)' },
  { value: 'createdAt,DESC', label: 'Created (newest)' },
  { value: 'createdAt,ASC', label: 'Created (oldest)' },
  { value: 'title,ASC', label: 'Title (A → Z)' },
  { value: 'title,DESC', label: 'Title (Z → A)' },
];

/** A linked product as the editor shows it. */
export interface BlogProduct {
  publicId: string;
  name: string;
  imageUrl?: string | null;
  sku?: string | null;
  price?: Money | null;
}

/**
 * When a PUBLISHED post shows: at its saved time, from the moment it is saved, or at a chosen time.
 * `keep` is only offered once the post has a publish time.
 */
export type PublishTiming = 'keep' | 'now' | 'custom';

export interface BlogFormValues {
  title: string;
  slug: string;
  authorName: string;
  kind: BlogPostKind;
  excerpt: string;
  body: string;
  coverImageUrl: string;
  status: BlogPostStatus;
  timing: PublishTiming;
  /** <input type="datetime-local"> value, for `custom`. */
  publishAt: string;
  tags: string[];
  seoTitle: string;
  seoDescription: string;
  prepMinutes: string;
  cookMinutes: string;
  servings: string;
  ingredients: string[];
  products: BlogProduct[];
}

export type BlogFormErrors = Partial<Record<keyof BlogFormValues, string>>;

export const EMPTY_BLOG_FORM: BlogFormValues = {
  title: '',
  slug: '',
  authorName: '',
  kind: 'ARTICLE',
  excerpt: '',
  body: '',
  coverImageUrl: '',
  status: 'DRAFT',
  timing: 'now',
  publishAt: '',
  tags: [],
  seoTitle: '',
  seoDescription: '',
  prepMinutes: '',
  cookMinutes: '',
  servings: '',
  ingredients: [''],
  products: [],
};

const numberText = (value?: number | null) => (typeof value === 'number' ? String(value) : '');

export function blogToForm(post: BlogPost): BlogFormValues {
  return {
    title: post.title ?? '',
    slug: post.slug ?? '',
    authorName: post.authorName ?? '',
    kind: post.kind === 'RECIPE' ? 'RECIPE' : 'ARTICLE',
    excerpt: post.excerpt ?? '',
    body: post.body ?? '',
    coverImageUrl: post.coverImageUrl ?? '',
    status: post.status === 'PUBLISHED' ? 'PUBLISHED' : 'DRAFT',
    timing: post.publishedAt ? 'keep' : 'now',
    publishAt: isoToLocalInput(post.publishedAt),
    tags: post.tags ?? [],
    seoTitle: post.seoTitle ?? '',
    seoDescription: post.seoDescription ?? '',
    prepMinutes: numberText(post.prepMinutes),
    cookMinutes: numberText(post.cookMinutes),
    servings: numberText(post.servings),
    ingredients: post.ingredients?.length ? post.ingredients : [''],
    products: (post.products ?? []).map(({ publicId, name, imageUrl, price }) => ({ publicId, name, imageUrl, price })),
  };
}

/** Published with a publish time still ahead: the shop shows it from then. */
export function isScheduled(post: Pick<BlogPostSummary, 'status' | 'publishedAt'>, now = Date.now()): boolean {
  return post.status === 'PUBLISHED' && Boolean(post.publishedAt) && Date.parse(post.publishedAt!) > now;
}

/** True when saving these values schedules the post for later. */
export function willSchedule(values: BlogFormValues, savedPublishedAt?: string | null): boolean {
  if (values.status !== 'PUBLISHED' || values.timing === 'now') return false;
  const at = values.timing === 'keep' ? savedPublishedAt : localInputToIso(values.publishAt);
  return Boolean(at) && Date.parse(at!) > Date.now();
}

function publishAtFor(values: BlogFormValues, savedPublishedAt?: string | null): string | undefined {
  if (values.status !== 'PUBLISHED') return undefined;
  if (values.timing === 'custom') return localInputToIso(values.publishAt);
  // Left out, the API keeps an earlier publish time, so "now" must be sent once there is one.
  if (values.timing === 'now') return savedPublishedAt ? new Date().toISOString() : undefined;
  return savedPublishedAt ?? undefined;
}

/** Validates against BlogPostRequest and builds the complete body for POST and PUT. */
export function buildBlogRequest(
  values: BlogFormValues,
  savedPublishedAt?: string | null,
): { errors: BlogFormErrors; payload: BlogPostRequest | null } {
  const errors: BlogFormErrors = {};
  const text = (key: 'title' | 'slug' | 'authorName' | 'excerpt' | 'coverImageUrl' | 'seoTitle' | 'seoDescription') => {
    const value = values[key].trim();
    if (value.length > BLOG_LIMITS[key]) errors[key] = `Use at most ${BLOG_LIMITS[key]} characters.`;
    return value;
  };
  const title = text('title');
  const slug = text('slug');
  const authorName = text('authorName');
  const excerpt = text('excerpt');
  const coverImageUrl = text('coverImageUrl');
  const seoTitle = text('seoTitle');
  const seoDescription = text('seoDescription');

  if (!title) errors.title = 'Blog title is required.';
  if (slug && !errors.slug && !COMBO_SLUG_PATTERN.test(slug)) errors.slug = 'Use lowercase letters, numbers and single dashes, e.g. thekua-recipe.';
  if (coverImageUrl && !errors.coverImageUrl && !/^https?:\/\/\S+$/.test(coverImageUrl)) errors.coverImageUrl = 'Enter a full image URL starting with http:// or https://.';
  if (!values.body.trim()) errors.body = 'Write some content before saving.';
  else if (values.body.length > BLOG_LIMITS.body) errors.body = `Use at most ${BLOG_LIMITS.body.toLocaleString('en-US')} characters.`;
  if (values.tags.length > BLOG_LIMITS.tags) errors.tags = `Use at most ${BLOG_LIMITS.tags} tags.`;
  if (values.products.length > BLOG_LIMITS.products) errors.products = `Link at most ${BLOG_LIMITS.products} products.`;
  if (values.status === 'PUBLISHED' && values.timing === 'custom' && !localInputToIso(values.publishAt)) {
    errors.publishAt = 'Choose a date and time.';
  }

  const whole = (key: 'prepMinutes' | 'cookMinutes' | 'servings', min: number, max: number): number | undefined => {
    const value = values[key].trim();
    if (!value) return undefined;
    const number = Number(value);
    if (!/^\d+$/.test(value) || number < min || number > max) {
      errors[key] = `Enter a whole number from ${min} to ${max}.`;
      return undefined;
    }
    return number;
  };
  let recipe: Pick<BlogPostRequest, 'prepMinutes' | 'cookMinutes' | 'servings' | 'ingredients'> = {};
  if (values.kind === 'RECIPE') {
    const ingredients = values.ingredients.map((item) => item.trim()).filter(Boolean);
    if (ingredients.length > BLOG_LIMITS.ingredients) errors.ingredients = `Use at most ${BLOG_LIMITS.ingredients} ingredients.`;
    recipe = {
      prepMinutes: whole('prepMinutes', 0, BLOG_LIMITS.minutes),
      cookMinutes: whole('cookMinutes', 0, BLOG_LIMITS.minutes),
      servings: whole('servings', 1, BLOG_LIMITS.servings),
      ingredients,
    };
  }

  if (Object.keys(errors).length > 0) return { errors, payload: null };
  return {
    errors,
    payload: {
      title,
      slug,
      authorName,
      kind: values.kind,
      excerpt,
      body: values.body,
      coverImageUrl,
      status: values.status,
      publishAt: publishAtFor(values, savedPublishedAt),
      tags: values.tags,
      seoTitle,
      seoDescription,
      productIds: values.products.map((product) => product.publicId),
      ...recipe,
    },
  };
}

export const BLOG_ACCESS_DENIED = 'You don’t have permission to manage blog posts.';

/** One readable message for a failed blog call, plus the form fields the API named. */
export function blogError(err: unknown, fallback: string, products: BlogProduct[] = []): { message: string; fields: BlogFormErrors; status?: number } {
  const { status, data } = (err && typeof err === 'object' ? err : {}) as { status?: number; data?: unknown };
  const problem = (data && typeof data === 'object' ? data : {}) as { errorCode?: string; detail?: string; fieldErrors?: { field?: string; message?: string }[] };
  const result = (message: string, fields: BlogFormErrors = {}) => ({ message, fields, status });

  if (status === undefined) return result(err instanceof TypeError ? 'Could not reach the server. Check your connection and try again.' : fallback);
  if (status === 401) return result('Your session has expired. Please sign in again.');
  if (status === 403) return result(BLOG_ACCESS_DENIED);
  if (status === 429) return result('Too many requests. Please wait a moment and try again.');
  if (status >= 500) return result(`${fallback} The server had a problem; please try again.`);
  if (problem.errorCode === 'SLUG_ALREADY_EXISTS') {
    return result('This slug is already used by another post.', { slug: 'Already in use. Choose a different slug.' });
  }

  // 400 or 404 for a linked product: "Product '<id>' was not found".
  const productId = /^Product '([^']+)'/.exec(problem.detail ?? '')?.[1];
  if (productId) {
    const name = products.find((product) => product.publicId === productId)?.name;
    const message = `${name ? `“${name}”` : 'A linked product'} no longer exists. Remove it and save again.`;
    return result(message, { products: message });
  }
  if (status === 404) return result('This blog post was not found. It may have been deleted.');

  const fields: BlogFormErrors = {};
  for (const { field, message } of Array.isArray(problem.fieldErrors) ? problem.fieldErrors : []) {
    const name = field?.split(/[.[]/)[0];
    const key = name === 'productIds' ? 'products' : name;
    if (key && message && key in EMPTY_BLOG_FORM) fields[key as keyof BlogFormValues] ??= message;
  }
  return result(Object.keys(fields).length > 0 ? 'Please correct the highlighted fields.' : problem.detail || fallback, fields);
}

/** A confirmation to show on the listing after the editor returns to it. */
let notice = '';
export const blogNotice = {
  set(message: string) { notice = message; },
  take(): string { const message = notice; notice = ''; return message; },
};
