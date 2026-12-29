'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ArrowRight, RotateCw } from 'lucide-react';
import BlogCard, { BlogCardSkeletons } from './BlogCard';
import { PRODUCT_BLOG_COUNT } from './product-blog';
import { blogListHref } from '../../lib/blog';
import { publicBlogService } from '../../services/public/public-blog.service';
import type { BlogPostPage } from '../../types/blog.types';
import './blog.css';

/** "Recipes with this product". `initial` is null when loading it failed; an empty list shows nothing. */
export default function ProductBlogSection({ slug, initial }: { slug: string; initial: BlogPostPage | null }) {
  const [data, setData] = useState(initial);
  const [loading, setLoading] = useState(false);

  const retry = async () => {
    setLoading(true);
    try {
      setData(await publicBlogService.list({ product: slug, size: PRODUCT_BLOG_COUNT }));
    } catch {
      // The message and its button stay.
    } finally {
      setLoading(false);
    }
  };

  if (data && data.content.length === 0) return null;

  return (
    <section className="wrap blog-section product-blog" aria-labelledby="product-blog-title" aria-busy={loading}>
      <div className="blog-section-head">
        <div>
          <h2 id="product-blog-title">Recipes with this product</h2>
          <p>Ideas and stories from our kitchen.</p>
        </div>
        {data && data.totalElements > data.content.length && (
          <Link className="blog-view-all" href={blogListHref({ product: slug })}>View all <ArrowRight size={14} aria-hidden="true" /></Link>
        )}
      </div>
      {loading ? <BlogCardSkeletons count={PRODUCT_BLOG_COUNT} compact /> : data ? (
        <div className="blog-grid is-compact">
          {data.content.map((post) => <BlogCard key={post.slug} post={post} variant="compact" />)}
        </div>
      ) : (
        <div className="blog-inline-error" role="alert">
          <span>We couldn&apos;t load the recipes right now.</span>
          <button type="button" onClick={retry}><RotateCw size={14} aria-hidden="true" /> Try again</button>
        </div>
      )}
    </section>
  );
}

export function ProductBlogSkeleton() {
  return (
    <section className="wrap blog-section product-blog" aria-hidden="true">
      <div className="skeleton blog-line" style={{ width: 240, height: 24, marginBottom: 14 }} />
      <BlogCardSkeletons count={PRODUCT_BLOG_COUNT} compact />
    </section>
  );
}
