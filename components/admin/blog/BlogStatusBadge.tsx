import { isScheduled } from '../../../lib/admin-blog';
import type { BlogPostSummary } from '../../../types/blog.types';

/** A post published with a future date is shown as Scheduled; the API itself only has DRAFT and PUBLISHED. */
export default function BlogStatusBadge({ post }: { post: Pick<BlogPostSummary, 'status' | 'publishedAt'> }) {
  if (post.status !== 'PUBLISHED') return <span className="badge gray">Draft</span>;
  return isScheduled(post)
    ? <span className="badge blue" title="Published, but only shown in the shop from its publish date">Scheduled</span>
    : <span className="badge green">Published</span>;
}

export function BlogKindBadge({ kind }: { kind?: string }) {
  return <span className={`badge ${kind === 'RECIPE' ? 'saffron' : 'gray'}`}>{kind === 'RECIPE' ? 'Recipe' : 'Article'}</span>;
}
