import { apiFetch } from '../../lib/api';
import type { BlogPost, BlogPostPage, BlogPostSummary } from '../../types/blog.types';

const BASE = '/api/v1/public/blog/posts';

/** Published posts, newest first; an optional extra, so a failure is an empty list. */
async function listPosts(size: number, tag?: string): Promise<BlogPostSummary[]> {
  const query = new URLSearchParams({ page: '0', size: String(size) });
  if (tag) query.set('tag', tag);
  try {
    const res = await apiFetch<BlogPostPage>(`${BASE}?${query.toString()}`, { next: { revalidate: 300 } });
    return Array.isArray(res?.content) ? res.content.filter((post) => post?.slug && post.title) : [];
  } catch {
    return [];
  }
}

/** The store's blog (public). */
export const publicBlogService = {
  /** GET /public/blog/posts/{slug} — 404 when unknown or not published. */
  getBySlug(slug: string): Promise<BlogPost> {
    return apiFetch<BlogPost>(`${BASE}/${encodeURIComponent(slug)}`, { next: { revalidate: 60 } });
  },

  /** Other posts to read next: ones sharing the post's first tag, then the newest. */
  async related(post: BlogPost, count = 3): Promise<BlogPostSummary[]> {
    const tag = post.tags?.find((value) => value?.trim());
    const [sameTag, newest] = await Promise.all([
      tag ? listPosts(count + 1, tag) : Promise.resolve([]),
      listPosts(count + 1),
    ]);
    const seen = new Set([post.slug]);
    return [...sameTag, ...newest]
      .filter((item) => !seen.has(item.slug) && Boolean(seen.add(item.slug)))
      .slice(0, count);
  },
};
