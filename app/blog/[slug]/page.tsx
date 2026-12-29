import type { Metadata } from 'next';
import { cache, Suspense } from 'react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, CalendarDays, Clock, CookingPot, Timer, UserRound, Users } from 'lucide-react';
import BlogCard, { BlogCardSkeletons } from '../../../components/blog/BlogCard';
import BlogImage from '../../../components/blog/BlogImage';
import MarkdownRenderer from '../../../components/common/MarkdownRenderer';
import ProductSlider from '../../../components/catalog/ProductSlider';
import StoreHeader from '../../../components/layout/StoreHeader';
import JsonLd from '../../../components/seo/JsonLd';
import { BLOG_PATH, blogListHref, blogPostHref, formatBlogDate, formatMinutes } from '../../../lib/blog';
import { absoluteUrl, metaDescription, pageMetadata, SITE_NAME } from '../../../lib/seo';
import { publicBlogService } from '../../../services/public/public-blog.service';
import type { BlogPost } from '../../../types/blog.types';
import '../../../components/blog/blog.css';

// Always asks the API: an edited post is up to date and one moved back to draft is gone at once.
export const dynamic = 'force-dynamic';

/** One request for metadata and page. Null = no such published post; other errors reach error.tsx. */
const loadPost = cache((slug: string) => publicBlogService.getBySlug(slug));

/** The API's JSON-LD; media paths the API client made relative are given their full address again. */
function structuredData(post: BlogPost): string | null {
  const data = post.structuredData;
  if (!data || typeof data !== 'object' || !(data['@type'] || data['@graph'])) return null;
  return JSON.stringify(data, (_key, value: unknown) => (
    typeof value === 'string' && value.startsWith('/media/') ? absoluteUrl(value) ?? value : value
  ));
}

export async function generateMetadata({ params }: { params: { slug: string } }): Promise<Metadata> {
  const post = await loadPost(params.slug);
  if (!post) return { title: `Blog not found | ${SITE_NAME}` };
  return pageMetadata({
    title: post.seoTitle?.trim() || `${post.title} | ${SITE_NAME}`,
    description: metaDescription(post.seoDescription, post.excerpt, post.body),
    path: blogPostHref(post.slug),
    image: post.coverImageUrl,
    imageAlt: post.title,
    article: { publishedTime: post.publishedAt, modifiedTime: post.updatedAt, author: post.authorName },
  });
}

async function MoreToRead({ post }: { post: BlogPost }) {
  const related = await publicBlogService.related(post, 3);
  if (related.length === 0) return null;
  return (
    <section className="wrap blog-section blog-related" aria-labelledby="blog-related-title">
      <div className="blog-section-head">
        <h2 id="blog-related-title">More from our kitchen</h2>
        <Link className="blog-view-all" href={BLOG_PATH}>View all posts</Link>
      </div>
      <div className="blog-grid is-compact is-three">{related.map((item) => <BlogCard key={item.slug} post={item} variant="compact" />)}</div>
    </section>
  );
}

export default async function BlogPostPage({ params }: { params: { slug: string } }) {
  const post = await loadPost(params.slug);
  if (!post) notFound();

  const recipe = post.kind === 'RECIPE';
  const published = formatBlogDate(post.publishedAt);
  const prep = post.prepMinutes ?? 0;
  const cook = post.cookMinutes ?? 0;
  const facts = recipe
    ? [
      { label: 'Preparation', value: formatMinutes(prep), Icon: Timer },
      { label: 'Cooking', value: formatMinutes(cook), Icon: CookingPot },
      { label: 'Total time', value: formatMinutes(prep + cook), Icon: Clock },
      { label: 'Servings', value: post.servings ? String(post.servings) : '', Icon: Users },
    ].filter((fact) => fact.value)
    : [];
  const ingredients = recipe ? (post.ingredients ?? []).filter((item) => item?.trim()) : [];
  const tags = Array.from(new Set((post.tags ?? []).filter((tag) => tag?.trim())));
  const products = post.products ?? [];

  return (
    <main className="policy-page blog-page">
      <JsonLd json={structuredData(post)} />
      <StoreHeader showSubNav />
      <nav className="wrap catalog-breadcrumbs" aria-label="Breadcrumb">
        <Link href="/">Home</Link>
        <span className="crumb-sep">/</span>
        <Link href={BLOG_PATH}>Blog &amp; Recipes</Link>
        <span className="crumb-sep">/</span>
        <span aria-current="page">{post.title}</span>
      </nav>

      <article className={`wrap blog-article${ingredients.length > 0 ? ' has-ingredients' : ''}`}>
        <header className="blog-head">
          <span className={`blog-kind${recipe ? ' is-recipe' : ''}`}>{recipe ? 'Recipe' : 'Article'}</span>
          <h1>{post.title}</h1>
          {post.excerpt && <p className="blog-excerpt">{post.excerpt}</p>}
          {(post.authorName || published) && (
            <div className="blog-meta">
              {post.authorName && <span><UserRound size={15} aria-hidden="true" /> {post.authorName}</span>}
              {published && (
                <span><CalendarDays size={15} aria-hidden="true" /> <time dateTime={post.publishedAt ?? undefined}>{published}</time></span>
              )}
            </div>
          )}
          {tags.length > 0 && (
            <ul className="blog-tags" aria-label="Tags">
              {tags.map((tag) => <li key={tag}><Link href={blogListHref({ tag })}>{tag}</Link></li>)}
            </ul>
          )}
        </header>

        {post.coverImageUrl && (
          <div className="blog-cover">
            <BlogImage src={post.coverImageUrl} alt={post.title} recipe={recipe} priority avoidCrop sizes="(max-width: 920px) 100vw, 880px" />
          </div>
        )}

        {facts.length > 0 && (
          <dl className="blog-facts" aria-label="Recipe information">
            {facts.map(({ label, value, Icon }) => (
              <div key={label}>
                <Icon size={20} strokeWidth={1.7} aria-hidden="true" />
                <dt>{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
        )}

        <div className="blog-body">
          {ingredients.length > 0 && (
            <section className="blog-ingredients" aria-labelledby="blog-ingredients-title">
              <h2 id="blog-ingredients-title">Ingredients</h2>
              <ul>
                {ingredients.map((item, index) => (
                  <li key={`${item}-${index}`}><label><input type="checkbox" /><span>{item}</span></label></li>
                ))}
              </ul>
            </section>
          )}
          {post.body?.trim() && <MarkdownRenderer content={post.body} />}
        </div>

      </article>

      {products.length > 0 && (
        // The slider's compact cards are styled for the product page.
        <div className="wrap product-page blog-products">
          <ProductSlider
            id="blog-products"
            title={recipe ? 'Shop the Ingredients' : 'Shop from this article'}
            subtitle="Products used in this post, ready to order."
            products={products}
            showDescription
            showViewLink
          />
        </div>
      )}

      <Suspense fallback={<div className="wrap blog-section"><BlogCardSkeletons count={3} compact /></div>}>
        <MoreToRead post={post} />
      </Suspense>

      <div className="wrap blog-end">
        <Link className="blog-button" href={BLOG_PATH}><ArrowLeft size={14} aria-hidden="true" /> Back to Blog</Link>
      </div>
    </main>
  );
}
