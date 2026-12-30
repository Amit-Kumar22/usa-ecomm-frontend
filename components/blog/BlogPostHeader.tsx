import Link from 'next/link';
import { BookOpen, CalendarDays, ChefHat, Clock, CookingPot, Timer, UserRound, Users } from 'lucide-react';
import BlogImage from './BlogImage';
import { blogKindInfo, blogListHref, formatBlogDate, formatMinutes, readingTime } from '../../lib/blog';
import type { BlogPost } from '../../types/blog.types';

const plain = (text?: string | null) => (text ?? '').replace(/[\s*_#>]+/g, ' ').trim();

function Intro({ post }: { post: BlogPost }) {
  const { recipe, label } = blogKindInfo(post.kind);
  const KindIcon = recipe ? ChefHat : BookOpen;
  const published = formatBlogDate(post.publishedAt);
  const reading = recipe ? '' : readingTime(post.body);
  const tags = Array.from(new Set((post.tags ?? []).filter((tag) => tag?.trim())));
  // An excerpt that only repeats the start of the text is kept short; it is read in full below.
  const excerpt = plain(post.excerpt);
  const repeated = excerpt && plain(post.body).startsWith(excerpt);

  return (
    <>
      <span className={`blog-kind${recipe ? ' is-recipe' : ''}`}><KindIcon size={13} strokeWidth={1.9} aria-hidden="true" />{label}</span>
      <h1>{post.title}</h1>
      {excerpt && <p className={`blog-excerpt${repeated ? ' is-short' : ''}`}>{post.excerpt}</p>}
      {(post.authorName || published || reading) && (
        <div className="blog-meta">
          {post.authorName && <span><UserRound size={15} aria-hidden="true" /> <span className="blog-sr">By </span>{post.authorName}</span>}
          {published && (
            <span><CalendarDays size={15} aria-hidden="true" /> <time dateTime={post.publishedAt ?? undefined}>{published}</time></span>
          )}
          {reading && <span><Clock size={15} aria-hidden="true" /> {reading}</span>}
        </div>
      )}
      {tags.length > 0 && (
        <ul className="blog-tags" aria-label="Tags">
          {tags.map((tag) => <li key={tag}><Link href={blogListHref({ tag })}>{tag}</Link></li>)}
        </ul>
      )}
    </>
  );
}

/** Picture beside the title; a recipe's times and servings run along the bottom. */
export default function BlogPostHeader({ post }: { post: BlogPost }) {
  const { recipe } = blogKindInfo(post.kind);
  const prep = post.prepMinutes ?? 0;
  const cook = post.cookMinutes ?? 0;
  const facts = (recipe ? [
    { label: 'Prep time', value: formatMinutes(prep), Icon: Timer },
    { label: 'Cook time', value: formatMinutes(cook), Icon: CookingPot },
    // Only worth its own place when it adds up two times.
    { label: 'Total time', value: prep > 0 && cook > 0 ? formatMinutes(prep + cook) : '', Icon: Clock },
    { label: 'Servings', value: post.servings ? String(post.servings) : '', Icon: Users },
  ] : []).filter((fact) => fact.value);

  return (
    <header className={`post-head${post.coverImageUrl ? '' : ' no-cover'}`}>
      {post.coverImageUrl && (
        <div className="blog-cover">
          <BlogImage src={post.coverImageUrl} alt={post.title} recipe={recipe} priority avoidCrop={0.6} sizes="(max-width: 760px) 100vw, 440px" />
        </div>
      )}
      <div className="post-head-text"><Intro post={post} /></div>
      {facts.length > 0 && (
        <dl className="blog-facts" aria-label="Recipe information">
          {facts.map(({ label, value, Icon }) => (
            <div key={label}>
              <dt><Icon size={16} strokeWidth={1.8} aria-hidden="true" /> {label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
      )}
    </header>
  );
}
