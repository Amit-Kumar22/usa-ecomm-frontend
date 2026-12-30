import Link from 'next/link';
import { ArrowRight, BookOpen, ChefHat, Clock } from 'lucide-react';
import BlogImage from './BlogImage';
import { blogKindInfo, blogListHref, blogPostHref, formatBlogDate, formatMinutes } from '../../lib/blog';
import type { BlogPostSummary } from '../../types/blog.types';
import './blog.css';

interface BlogCardProps {
  post: BlogPostSummary;
  /** `lead`: the wide card at the top of the listing. */
  variant?: 'default' | 'lead';
  headingLevel?: 'h2' | 'h3';
}

const SIZES = {
  default: '(max-width: 1000px) 40vw, 390px',
  lead: '(max-width: 760px) 100vw, 500px',
};

/** The title's link covers the whole card, so there is one link per post. */
export default function BlogCard({ post, variant = 'default', headingLevel: Heading = 'h3' }: BlogCardProps) {
  const { recipe, label } = blogKindInfo(post.kind);
  const KindIcon = recipe ? ChefHat : BookOpen;
  const time = recipe ? formatMinutes(post.totalMinutes) : '';
  const date = formatBlogDate(post.publishedAt);
  const tags = variant === 'lead' ? Array.from(new Set((post.tags ?? []).filter((tag) => tag?.trim()))).slice(0, 4) : [];

  return (
    <article className={`blog-card is-${variant} ${recipe ? 'is-recipe' : 'is-story'}`}>
      <div className="blog-card-media">
        <BlogImage src={post.coverImageUrl} alt="" recipe={recipe} priority={variant === 'lead'} sizes={SIZES[variant]} />
      </div>
      <div className="blog-card-text">
        <p className="blog-card-kicker">
          <span className={`blog-kind${recipe ? ' is-recipe' : ''}`}><KindIcon size={14} strokeWidth={1.9} aria-hidden="true" />{label}</span>
          {time && <span className="blog-card-time"><Clock size={13} aria-hidden="true" /><span className="blog-sr">Total time </span>{time}</span>}
        </p>
        <Heading className="blog-card-title"><Link href={blogPostHref(post.slug)}>{post.title}</Link></Heading>
        {post.excerpt && <p className="blog-card-excerpt">{post.excerpt}</p>}
        {tags.length > 0 && (
          <ul className="blog-tags" aria-label="Tags">
            {tags.map((tag) => <li key={tag}><Link href={blogListHref({ tag })}>{tag}</Link></li>)}
          </ul>
        )}
        <div className="blog-card-foot">
          <p className="blog-card-meta">
            {post.authorName && <span>{post.authorName}</span>}
            {date && <time dateTime={post.publishedAt ?? undefined}>{date}</time>}
          </p>
          <span className="blog-card-more" aria-hidden="true">Read more <ArrowRight size={14} /></span>
        </div>
      </div>
    </article>
  );
}

interface BlogGridProps {
  posts: BlogPostSummary[];
  /** Cards in a full row on a wide screen. */
  columns?: 3 | 4;
  headingLevel?: 'h2' | 'h3';
}

/** A row of equal cards. One or two posts lie on their side, so the row is filled without large cards. */
export function BlogGrid({ posts, columns = 3, headingLevel }: BlogGridProps) {
  return (
    <div className={`blog-grid${columns === 4 ? ' is-four' : ''}`} data-count={posts.length}>
      {posts.map((post) => <BlogCard key={post.slug} post={post} headingLevel={headingLevel} />)}
    </div>
  );
}

export function BlogCardSkeletons({ count, columns = 3 }: { count: number; columns?: 3 | 4 }) {
  return (
    <div className={`blog-grid${columns === 4 ? ' is-four' : ''}`} data-count={count} aria-hidden="true">
      {Array.from({ length: count }, (_, index) => (
        <div key={index} className="blog-card is-skeleton">
          <div className="blog-card-media skeleton" />
          <div className="blog-card-text">
            <div className="skeleton blog-line" style={{ width: '35%' }} />
            <div className="skeleton blog-line" style={{ width: '85%', height: 17 }} />
            <div className="skeleton blog-line" />
            <div className="skeleton blog-line" style={{ width: '60%' }} />
          </div>
        </div>
      ))}
    </div>
  );
}
