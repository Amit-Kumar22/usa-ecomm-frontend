import type { Metadata } from 'next';
import { cache, Suspense } from 'react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { BlogCardSkeletons, BlogGrid } from '../../../components/blog/BlogCard';
import BlogPostHeader from '../../../components/blog/BlogPostHeader';
import MarkdownRenderer from '../../../components/common/MarkdownRenderer';
import OpenAtTop from '../../../components/common/OpenAtTop';
import ProductSlider from '../../../components/catalog/ProductSlider';
import StoreHeader from '../../../components/layout/StoreHeader';
import JsonLd from '../../../components/seo/JsonLd';
import { BLOG_PATH, blogKindInfo, blogPostHref, splitParagraphs } from '../../../lib/blog';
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
  const { posts, sameKind } = await publicBlogService.related(post, 3);
  if (posts.length === 0) return null;
  const { plural, href } = blogKindInfo(post.kind);
  return (
    <section className="wrap blog-section blog-related" aria-labelledby="blog-related-title">
      <div className="blog-section-head">
        <h2 id="blog-related-title">{sameKind ? `Related ${plural}` : 'More from our kitchen'}</h2>
        <Link className="blog-view-all" href={sameKind ? href : BLOG_PATH}>
          View all{sameKind ? ` ${plural.toLowerCase()}` : ''} <ArrowRight size={14} aria-hidden="true" />
        </Link>
      </div>
      <BlogGrid posts={posts} />
    </section>
  );
}

export default async function BlogPostPage({ params }: { params: { slug: string } }) {
  const post = await loadPost(params.slug);
  if (!post) notFound();

  const { recipe, plural, href: listHref } = blogKindInfo(post.kind);
  const ingredients = recipe ? (post.ingredients ?? []).filter((item) => item?.trim()) : [];
  const products = post.products ?? [];
  const body = splitParagraphs(post.body?.trim() ?? '');
  // Numbered steps get a heading, unless the post brings its own.
  const untitledSteps = recipe && /^\d+[.)]\s/m.test(body) && !/^#{1,6}\s/m.test(body);

  return (
    <main className={`policy-page blog-page blog-post ${recipe ? 'is-recipe' : 'is-story'}`}>
      <OpenAtTop key={post.slug} />
      <JsonLd json={structuredData(post)} />
      <StoreHeader showSubNav />
      <nav className="wrap catalog-breadcrumbs" aria-label="Breadcrumb">
        <Link href="/">Home</Link>
        <span className="crumb-sep">/</span>
        <Link href={BLOG_PATH}>Blog &amp; Recipes</Link>
        <span className="crumb-sep">/</span>
        <Link href={listHref}>{plural}</Link>
        <span className="crumb-sep">/</span>
        <span aria-current="page">{post.title}</span>
      </nav>

      <article className={`wrap blog-article${ingredients.length > 0 ? ' has-ingredients' : ''}`}>
        <Link className="blog-back" href={listHref}><ArrowLeft size={15} aria-hidden="true" /> Back to {plural}</Link>
        <BlogPostHeader post={post} />

        {(ingredients.length > 0 || body) && (
          <div className="blog-body">
            {ingredients.length > 0 && (
              <section className="blog-ingredients" aria-labelledby="blog-ingredients-title">
                <h2 id="blog-ingredients-title">Ingredients <span>{ingredients.length} {ingredients.length === 1 ? 'item' : 'items'}</span></h2>
                <ul>
                  {ingredients.map((item, index) => (
                    <li key={`${item}-${index}`}><label><input type="checkbox" /><span>{item}</span></label></li>
                  ))}
                </ul>
              </section>
            )}
            {body && (
              <div className="blog-text">
                {untitledSteps && <h2 className="blog-steps-title">How to make it</h2>}
                <MarkdownRenderer content={body} />
              </div>
            )}
          </div>
        )}
      </article>

      {products.length > 0 && (
        // The slider's compact cards are styled for the product page.
        <div className="wrap product-page blog-products">
          <ProductSlider
            id="blog-products"
            title={recipe ? 'Shop the Ingredients' : 'Shop from this story'}
            subtitle="Products used in this post, ready to order."
            products={products}
            showDescription
            showViewLink
          />
        </div>
      )}

      <Suspense fallback={<div className="wrap blog-section"><BlogCardSkeletons count={3} /></div>}>
        <MoreToRead post={post} />
      </Suspense>

      <div className="wrap blog-end">
        <Link className="blog-button" href={listHref}><ArrowLeft size={14} aria-hidden="true" /> Back to {plural}</Link>
      </div>
    </main>
  );
}
