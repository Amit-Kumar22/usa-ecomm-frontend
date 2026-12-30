import type { Metadata } from 'next';
import { Suspense } from 'react';
import Link from 'next/link';
import { BlogCardSkeletons } from '../../components/blog/BlogCard';
import { BlogKindFilter, BlogTagFilter } from '../../components/blog/BlogFilterBar';
import BlogResults from '../../components/blog/BlogResults';
import ThekuaArt from '../../components/blog/ThekuaArt';
import StoreHeader from '../../components/layout/StoreHeader';
import { blogListHref, parseBlogFilters } from '../../lib/blog';
import { pageMetadata, SITE_NAME } from '../../lib/seo';
import '../../components/blog/blog.css';

// Always asks the API, so a newly published post is listed straight away.
export const dynamic = 'force-dynamic';

interface Props {
  searchParams: Record<string, string | string[] | undefined>;
}

const INTRO = 'Traditional Bihari recipes, festival food and the stories behind them, with everything you need to cook along.';

export function generateMetadata({ searchParams }: Props): Metadata {
  const filters = parseBlogFilters(searchParams);
  const name = filters.kind === 'RECIPE' ? 'Recipes' : filters.kind === 'ARTICLE' ? 'Stories' : 'Blog & Recipes';
  const title = [filters.tag ? `${name}: ${filters.tag}` : name, filters.page > 1 ? `Page ${filters.page}` : ''].filter(Boolean).join(' - ');
  return pageMetadata({ title: `${title} | ${SITE_NAME}`, description: INTRO, path: blogListHref(filters) });
}

export default function BlogPage({ searchParams }: Props) {
  const filters = parseBlogFilters(searchParams);
  return (
    <main className="policy-page blog-page">
      <StoreHeader showSubNav />
      <nav className="wrap catalog-breadcrumbs" aria-label="Breadcrumb">
        <Link href="/">Home</Link>
        <span className="crumb-sep">/</span>
        <span aria-current="page">Blog &amp; Recipes</span>
      </nav>
      <div className="wrap blog-list">
        <header className="blog-hero">
          <div>
            <p className="blog-label">SANSKARVIRASAT JOURNAL</p>
            <h1>Explore Stories &amp; Recipes</h1>
            <p>{INTRO}</p>
          </div>
          <ThekuaArt />
        </header>
        <div className="blog-filters">
          <BlogKindFilter filters={filters} />
          <Suspense fallback={<div className="skeleton blog-tag-skeleton" aria-hidden="true" />}>
            <BlogTagFilter filters={filters} />
          </Suspense>
        </div>
        {/* The key shows the placeholders again for each new selection. */}
        <Suspense key={blogListHref(filters)} fallback={<BlogCardSkeletons count={6} />}>
          <BlogResults filters={filters} />
        </Suspense>
      </div>
    </main>
  );
}
