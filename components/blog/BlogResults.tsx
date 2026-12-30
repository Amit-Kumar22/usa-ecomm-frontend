import Link from 'next/link';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import BlogCard, { BlogGrid } from './BlogCard';
import BlogRetry from './BlogRetry';
import { blogListHref, BLOG_PAGE_SIZE, type BlogFilters } from '../../lib/blog';
import { publicBlogService } from '../../services/public/public-blog.service';
import type { BlogPostPage } from '../../types/blog.types';

/** First, last and the pages around the current one; 0 marks a gap. */
function pageNumbers(current: number, total: number): number[] {
  const shown = Array.from({ length: total }, (_, index) => index + 1)
    .filter((page) => page === 1 || page === total || Math.abs(page - current) <= 1);
  return shown.flatMap((page, index) => (index > 0 && page - shown[index - 1] > 1 ? [0, page] : [page]));
}

function Pagination({ filters, total }: { filters: BlogFilters; total: number }) {
  if (total <= 1) return null;
  const { page } = filters;
  const href = (target: number) => blogListHref({ ...filters, page: target });
  return (
    <nav className="blog-pagination" aria-label="Blog pages">
      {page > 1 && <Link className="blog-page-link" rel="prev" href={href(page - 1)}><ChevronLeft size={15} aria-hidden="true" /> Previous</Link>}
      {pageNumbers(page, total).map((number, index) => (number === 0
        ? <span key={`gap-${index}`} aria-hidden="true">…</span>
        : (
          <Link key={number} className="blog-page-link is-number" href={href(number)} aria-label={`Page ${number}`} aria-current={number === page ? 'page' : undefined}>
            {number}
          </Link>
        )))}
      {page < total && <Link className="blog-page-link" rel="next" href={href(page + 1)}>Next <ChevronRight size={15} aria-hidden="true" /></Link>}
    </nav>
  );
}

/** The posts for the current filters, or why there are none. */
export default async function BlogResults({ filters }: { filters: BlogFilters }) {
  const { kind, tag, product, page } = filters;
  let result: BlogPostPage;
  try {
    result = await publicBlogService.list({ kind, tag, product, page: page - 1, size: BLOG_PAGE_SIZE });
  } catch (error) {
    const rejected = (error as { status?: unknown } | null)?.status === 400;
    return (
      <div className="blog-state" role="alert">
        <h2>{rejected ? 'We couldn’t use these filters' : 'Posts are temporarily unavailable'}</h2>
        <p>{rejected ? 'Clear the filters to see every post.' : 'We couldn’t load the blog right now. Please try again.'}</p>
        {rejected ? <Link className="btn primary" href={blogListHref()}>Show all posts</Link> : <BlogRetry />}
      </div>
    );
  }

  const { content, totalPages } = result;
  const filtered = Boolean(kind || tag || product);
  if (content.length === 0) {
    const pastEnd = page > 1 && totalPages > 0;
    return (
      <div className="blog-state">
        <h2>{pastEnd ? 'There are no posts on this page' : filtered ? 'No posts match these filters' : 'No posts yet'}</h2>
        <p>{pastEnd || filtered ? 'Try another selection to keep reading.' : 'New recipes and stories will appear here as soon as they are published.'}</p>
        {pastEnd
          ? <Link className="btn primary" href={blogListHref({ ...filters, page: 1 })}>Go to the first page</Link>
          : <Link className="btn primary" href={filtered ? blogListHref() : '/shop'}>{filtered ? 'Show all posts' : 'Browse products'}</Link>}
      </div>
    );
  }

  // The wide card only leads when a full row follows it; a short list is one row of equal cards.
  const lead = content.length > 3 ? content[0] : null;
  return (
    <>
      {lead && <BlogCard post={lead} variant="lead" headingLevel="h2" />}
      <BlogGrid posts={lead ? content.slice(1) : content} headingLevel="h2" />
      <Pagination filters={filters} total={totalPages} />
    </>
  );
}
