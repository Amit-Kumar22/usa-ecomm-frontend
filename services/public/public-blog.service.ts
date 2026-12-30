import { apiFetch } from '../../lib/api';
import type { BlogPost, BlogPostPage, BlogPostSummary, PublicBlogParams } from '../../types/blog.types';

const BASE = '/api/v1/public/blog/posts';

// Never cached: a post published, edited or taken back to draft in the admin panel
// must show (or stop showing) on the very next visit.
const FRESH: RequestInit = { cache: 'no-store' };

/** The API only lists published posts; anything else must never reach a page. */
const isPublic = (post?: Pick<BlogPostSummary, 'slug' | 'title' | 'status'> | null) =>
  Boolean(post?.slug && post.title && (!post.status || post.status === 'PUBLISHED'));

/** The store's blog (public). */
export const publicBlogService = {
  /** GET /public/blog/posts: published posts, newest first. `page` is zero-based. */
  async list({ kind, tag, product, page = 0, size = 12 }: PublicBlogParams = {}): Promise<BlogPostPage> {
    const query = new URLSearchParams();
    if (kind) query.set('kind', kind);
    if (tag) query.set('tag', tag);
    if (product) query.set('product', product);
    query.set('page', String(page));
    query.set('size', String(size));
    const res = await apiFetch<BlogPostPage | null>(`${BASE}?${query.toString()}`, FRESH);
    const content = Array.isArray(res?.content) ? res.content.filter(isPublic) : [];
    return {
      content,
      page: res?.page ?? page,
      size: res?.size ?? size,
      totalElements: res?.totalElements ?? content.length,
      totalPages: res?.totalPages ?? (content.length ? 1 : 0),
    };
  },

  /** GET /public/blog/posts/{slug}. Null when unknown, a draft or not yet published. */
  async getBySlug(slug: string): Promise<BlogPost | null> {
    try {
      const post = await apiFetch<BlogPost | null>(`${BASE}/${encodeURIComponent(slug)}`, FRESH);
      return isPublic(post) ? post : null;
    } catch (error) {
      if ((error as { status?: unknown } | null)?.status === 404) return null;
      throw error;
    }
  },

  /**
   * Tags to filter by, most used first. The API has no tag list, so they are read from
   * the newest 50 posts (its largest page). An optional extra: empty when it fails.
   */
  async tags(kind?: PublicBlogParams['kind'], max = 14): Promise<string[]> {
    try {
      const { content } = await this.list({ kind, size: 50 });
      const counts = new Map<string, number>();
      content.forEach((post) => new Set(post.tags ?? []).forEach((tag) => {
        if (tag?.trim()) counts.set(tag, (counts.get(tag) ?? 0) + 1);
      }));
      return Array.from(counts).sort((a, b) => b[1] - a[1]).slice(0, max).map(([tag]) => tag);
    } catch {
      return [];
    }
  },

  /**
   * Other posts of the same kind to read next: ones sharing the post's first tag, then the newest.
   * While there are none, the newest posts of any kind (`sameKind` is false).
   */
  async related(post: BlogPost, count = 4): Promise<{ posts: BlogPostSummary[]; sameKind: boolean }> {
    const kind = post.kind === 'RECIPE' ? 'RECIPE' : 'ARTICLE';
    const tag = post.tags?.find((value) => value?.trim());
    const posts = (params: PublicBlogParams) => this.list(params).then((res) => res.content, () => []);
    const [sameTag, newest] = await Promise.all([
      tag ? posts({ kind, tag, size: count + 1 }) : [],
      posts({ kind, size: count + 1 }),
    ]);
    const seen = new Set([post.slug]);
    const unseen = (items: BlogPostSummary[]) => items
      .filter((item) => !seen.has(item.slug) && Boolean(seen.add(item.slug)))
      .slice(0, count);
    const same = unseen([...sameTag, ...newest]);
    if (same.length > 0) return { posts: same, sameKind: true };
    return { posts: unseen(await posts({ size: count + 1 })), sameKind: false };
  },
};
