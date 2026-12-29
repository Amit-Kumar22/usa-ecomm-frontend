'use client';

import Link from 'next/link';
import BlogRetry from '../../../components/blog/BlogRetry';
import StoreHeader from '../../../components/layout/StoreHeader';
import { BLOG_PATH } from '../../../lib/blog';

export default function BlogPostError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="policy-page">
      <StoreHeader showSubNav />
      <section className="policy-error wrap" role="alert">
        <h1>This post is temporarily unavailable</h1>
        <p>We couldn&apos;t load it right now. Please try again.</p>
        <div className="policy-error-actions">
          <BlogRetry onRetry={reset} />
          <Link className="btn ghost" href={BLOG_PATH}>Back to the blog</Link>
        </div>
      </section>
    </main>
  );
}
