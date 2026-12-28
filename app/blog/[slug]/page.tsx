import type { Metadata } from 'next';
import { cache } from 'react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { CalendarDays, Clock, UserRound, Users } from 'lucide-react';
import MarkdownRenderer from '../../../components/common/MarkdownRenderer';
import ProductSlider from '../../../components/catalog/ProductSlider';
import StoreHeader from '../../../components/layout/StoreHeader';
import JsonLd from '../../../components/seo/JsonLd';
import { absoluteUrl, metaDescription, pageMetadata, SITE_NAME } from '../../../lib/seo';
import { publicBlogService } from '../../../services/public/public-blog.service';
import type { BlogPost } from '../../../types/blog.types';

export const dynamic = 'force-dynamic';

/** One request for metadata and page. Null = no such published post; other errors reach error.tsx. */
const loadPost = cache(async (slug: string): Promise<BlogPost | null> => {
  try {
    const post = await publicBlogService.getBySlug(slug);
    return post?.title ? post : null;
  } catch (error) {
    if ((error as { status?: unknown } | null)?.status === 404) return null;
    throw error;
  }
});

function formatDate(iso?: string | null): string {
  const date = iso ? new Date(iso) : null;
  return date && !Number.isNaN(date.getTime())
    ? date.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' })
    : '';
}

function minutes(value?: number | null): string {
  if (!value || value <= 0) return '';
  const hours = Math.floor(value / 60);
  const rest = value % 60;
  return [hours ? `${hours} hr` : '', rest ? `${rest} min` : ''].filter(Boolean).join(' ');
}

/** The API's JSON-LD; media paths the API client made relative are given their full address again. */
function structuredData(post: BlogPost): string | null {
  if (!post.structuredData || typeof post.structuredData !== 'object') return null;
  return JSON.stringify(post.structuredData, (_key, value: unknown) => (
    typeof value === 'string' && value.startsWith('/media/') ? absoluteUrl(value) ?? value : value
  ));
}

export async function generateMetadata({ params }: { params: { slug: string } }): Promise<Metadata> {
  const post = await loadPost(params.slug);
  if (!post) return { title: `Page Not Found | ${SITE_NAME}` };
  return pageMetadata({
    title: post.seoTitle?.trim() || `${post.title} | ${SITE_NAME}`,
    description: metaDescription(post.seoDescription, post.excerpt, post.body),
    path: `/blog/${encodeURIComponent(post.slug || params.slug)}`,
    image: post.coverImageUrl,
    imageAlt: post.title,
    article: { publishedTime: post.publishedAt, modifiedTime: post.updatedAt, author: post.authorName },
  });
}

export default async function BlogPostPage({ params }: { params: { slug: string } }) {
  const post = await loadPost(params.slug);
  if (!post) notFound();

  const related = await publicBlogService.related(post);
  const recipe = post.kind === 'RECIPE';
  const published = formatDate(post.publishedAt);
  const facts = recipe
    ? [
      { label: 'Prep', value: minutes(post.prepMinutes) },
      { label: 'Cook', value: minutes(post.cookMinutes) },
      { label: 'Serves', value: post.servings ? String(post.servings) : '' },
    ].filter((fact) => fact.value)
    : [];
  const ingredients = (post.ingredients ?? []).filter((item) => item?.trim());
  const products = post.products ?? [];

  return (
    <main className="policy-page blog-page">
      <JsonLd json={structuredData(post)} />
      <StoreHeader showSubNav />
      <nav className="wrap catalog-breadcrumbs" aria-label="Breadcrumb">
        <Link href="/">Home</Link>
        <span className="crumb-sep">/</span>
        <span>Blog</span>
        <span className="crumb-sep">/</span>
        <span aria-current="page">{post.title}</span>
      </nav>

      <article className="wrap blog-article">
        <header className="blog-head">
          <span className="blog-kind">{recipe ? 'Recipe' : 'Article'}</span>
          <h1>{post.title}</h1>
          {post.excerpt && <p className="blog-excerpt">{post.excerpt}</p>}
          <div className="blog-meta">
            {post.authorName && <span><UserRound size={14} aria-hidden="true" /> {post.authorName}</span>}
            {published && (
              <span><CalendarDays size={14} aria-hidden="true" /> <time dateTime={post.publishedAt ?? undefined}>{published}</time></span>
            )}
          </div>
        </header>

        {post.coverImageUrl && (
          // eslint-disable-next-line @next/next/no-img-element
          <img className="blog-cover" src={post.coverImageUrl} alt={post.title} />
        )}

        {facts.length > 0 && (
          <dl className="blog-facts">
            {facts.map((fact) => (
              <div key={fact.label}>
                <dt>{fact.label === 'Serves' ? <Users size={14} aria-hidden="true" /> : <Clock size={14} aria-hidden="true" />} {fact.label}</dt>
                <dd>{fact.value}</dd>
              </div>
            ))}
          </dl>
        )}

        {ingredients.length > 0 && (
          <section className="blog-ingredients" aria-labelledby="blog-ingredients-title">
            <h2 id="blog-ingredients-title">Ingredients</h2>
            <ul>{ingredients.map((item, index) => <li key={`${item}-${index}`}>{item}</li>)}</ul>
          </section>
        )}

        {post.body?.trim() && <MarkdownRenderer content={post.body} />}

        {(post.tags?.length ?? 0) > 0 && (
          <ul className="blog-tags" aria-label="Tags">
            {post.tags!.map((tag) => <li key={tag}>{tag}</li>)}
          </ul>
        )}
      </article>

      {products.length > 0 && (
        // The slider's compact cards are styled for the product page.
        <div className="wrap product-page blog-products">
          <ProductSlider
            id="blog-products"
            title={recipe ? 'Shop this recipe' : 'Shop from this article'}
            subtitle="Products mentioned in this post"
            products={products}
          />
        </div>
      )}

      {related.length > 0 && (
        <section className="wrap blog-related" aria-labelledby="blog-related-title">
          <h2 id="blog-related-title">More to read</h2>
          <div className="blog-related-grid">
            {related.map((item) => (
              <Link key={item.slug} href={`/blog/${encodeURIComponent(item.slug)}`} className="blog-card">
                {item.coverImageUrl && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={item.coverImageUrl} alt="" loading="lazy" />
                )}
                <span className="blog-card-text">
                  <small>{[item.kind === 'RECIPE' ? 'Recipe' : 'Article', minutes(item.totalMinutes) || formatDate(item.publishedAt)].filter(Boolean).join(' · ')}</small>
                  <b>{item.title}</b>
                  {item.excerpt && <span>{item.excerpt}</span>}
                </span>
              </Link>
            ))}
          </div>
        </section>
      )}
    </main>
  );
}
