import Link from 'next/link';
import { ArrowRight, Clock } from 'lucide-react';
import BlogImage from './BlogImage';
import { blogListHref, blogPostHref, formatBlogDate, formatMinutes } from '../../lib/blog';
import type { BlogPostSummary } from '../../types/blog.types';
import './blog.css';

interface BlogCardProps {
  post: BlogPostSummary;
  /**
   * `lead`: the wide card at the top of the listing. `compact`: the small card of the homepage,
   * product pages and "More to read", which lies on its side on tablets and phones.
   */
  variant?: 'default' | 'lead' | 'compact';
  headingLevel?: 'h2' | 'h3';
}

const SIZES = {
  default: '(max-width: 560px) 100vw, (max-width: 1000px) 50vw, 390px',
  lead: '(max-width: 760px) 100vw, 560px',
  compact: '(max-width: 1000px) 160px, 300px',
};

/** The title's link covers the whole card, so there is one link per post. */
export default function BlogCard({ post, variant = 'default', headingLevel: Heading = 'h3' }: BlogCardProps) {
  const recipe = post.kind === 'RECIPE';
  const time = recipe ? formatMinutes(post.totalMinutes) : '';
  const date = formatBlogDate(post.publishedAt);
  const author = variant === 'compact' ? '' : post.authorName;
  const tags = variant === 'lead' ? Array.from(new Set((post.tags ?? []).filter((tag) => tag?.trim()))).slice(0, 4) : [];

  return (
    <article className={`blog-card is-${variant}`}>
      <div className="blog-card-media">
        <BlogImage src={post.coverImageUrl} alt="" recipe={recipe} priority={variant === 'lead'} sizes={SIZES[variant]} />
        <span className={`blog-kind${recipe ? ' is-recipe' : ''}`}>{recipe ? 'Recipe' : 'Article'}</span>
        {time && (
          <span className="blog-card-time">
            <Clock size={12} aria-hidden="true" /><span className="blog-sr">Total time </span>{time}
          </span>
        )}
      </div>
      <div className="blog-card-text">
        <Heading className="blog-card-title"><Link href={blogPostHref(post.slug)}>{post.title}</Link></Heading>
        {post.excerpt && <p className="blog-card-excerpt">{post.excerpt}</p>}
        {tags.length > 0 && (
          <ul className="blog-tags" aria-label="Tags">
            {tags.map((tag) => <li key={tag}><Link href={blogListHref({ tag })}>{tag}</Link></li>)}
          </ul>
        )}
        <div className="blog-card-foot">
          <p className="blog-card-meta">
            {author && <span>{author}</span>}
            {date && <time dateTime={post.publishedAt ?? undefined}>{date}</time>}
          </p>
          <span className="blog-card-more" aria-hidden="true">Read more <ArrowRight size={13} /></span>
        </div>
      </div>
    </article>
  );
}

export function BlogCardSkeletons({ count, compact = false }: { count: number; compact?: boolean }) {
  return (
    <div className={`blog-grid${compact ? ' is-compact' : ''}`} aria-hidden="true">
      {Array.from({ length: count }, (_, index) => (
        <div key={index} className={`blog-card is-${compact ? 'compact' : 'default'}`}>
          <div className="blog-card-media skeleton" />
          <div className="blog-card-text">
            <div className="skeleton blog-line" style={{ width: '85%', height: 17 }} />
            <div className="skeleton blog-line" />
            <div className="skeleton blog-line" style={{ width: '60%' }} />
          </div>
        </div>
      ))}
    </div>
  );
}
