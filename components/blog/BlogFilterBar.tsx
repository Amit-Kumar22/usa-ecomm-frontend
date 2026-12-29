import Link from 'next/link';
import { X } from 'lucide-react';
import { blogListHref, type BlogFilters } from '../../lib/blog';
import { publicBlogService } from '../../services/public/public-blog.service';

const KINDS = [
  { value: undefined, label: 'All' },
  { value: 'RECIPE', label: 'Recipes' },
  { value: 'ARTICLE', label: 'Articles' },
] as const;

/** Every filter is a link that keeps the others and goes back to the first page. */
export function BlogKindFilter({ filters }: { filters: BlogFilters }) {
  return (
    <nav className="blog-kinds" aria-label="Filter by type">
      {KINDS.map(({ value, label }) => (
        <Link
          key={label}
          href={blogListHref({ ...filters, kind: value, page: 1 })}
          aria-current={filters.kind === value ? 'true' : undefined}
          scroll={false}
        >
          {label}
        </Link>
      ))}
      {filters.product && (
        <Link className="is-removable" href={blogListHref({ ...filters, product: undefined, page: 1 })} scroll={false}>
          Using: {filters.product.replace(/-/g, ' ')} <X size={13} aria-hidden="true" /><span className="blog-sr">Remove filter</span>
        </Link>
      )}
    </nav>
  );
}

export async function BlogTagFilter({ filters }: { filters: BlogFilters }) {
  const tags = await publicBlogService.tags(filters.kind);
  // The chosen tag stays visible, so it can always be removed.
  const shown = filters.tag && !tags.includes(filters.tag) ? [filters.tag, ...tags] : tags;
  if (shown.length === 0) return null;
  return (
    <nav className="blog-tag-filter" aria-label="Filter by tag">
      <span>Tags</span>
      {shown.map((tag) => {
        const active = tag === filters.tag;
        return (
          <Link
            key={tag}
            href={blogListHref({ ...filters, tag: active ? undefined : tag, page: 1 })}
            aria-current={active ? 'true' : undefined}
            scroll={false}
          >
            {tag}{active && <><X size={12} aria-hidden="true" /><span className="blog-sr">Remove filter</span></>}
          </Link>
        );
      })}
    </nav>
  );
}
