import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import CatalogListing from '../../../components/catalog/CatalogListing';
import StoreHeader from '../../../components/layout/StoreHeader';
import { publicCategoryService } from '../../../services/public/public-category.service';
import { categoryHref, findCategoryPath } from '../../../lib/catalog';
import { metaDescription, pageMetadata } from '../../../lib/seo';
import type { CategoryNode } from '../../../types/category.types';

async function resolveCategory(slug: string): Promise<{ tree: CategoryNode[]; failed: boolean }> {
  try {
    const tree = await publicCategoryService.tree();
    return { tree: Array.isArray(tree) ? tree : [], failed: false };
  } catch {
    return { tree: [], failed: true };
  }
}

export async function generateMetadata({ params }: { params: { slug: string } }): Promise<Metadata> {
  const { tree } = await resolveCategory(params.slug);
  const path = findCategoryPath(tree, params.slug);
  const node = path[path.length - 1];
  if (!node) return { title: 'Category | SanskarVirasat' };
  return pageMetadata({
    title: `${node.name} | SanskarVirasat`,
    description: metaDescription(node.description, `Shop ${node.name} online and get authentic Bihari flavours delivered across the USA.`),
    path: categoryHref(node.slug),
    image: node.imageUrl,
    imageAlt: node.name,
  });
}

export default async function CategoryPage({ params }: { params: { slug: string } }) {
  const { tree, failed } = await resolveCategory(params.slug);

  if (failed) {
    return (
      <main>
        <StoreHeader showSubNav />
        <div className="wrap page-loading">
          <h1>Category unavailable</h1>
          <p>We could not load this category right now. Please try again shortly.</p>
        </div>
      </main>
    );
  }

  const path = findCategoryPath(tree, params.slug);
  if (path.length === 0) notFound();

  const node = path[path.length - 1];
  const breadcrumbs = [
    { label: 'Home', href: '/' },
    { label: 'Categories', href: '/categories' },
    ...path.map((item, index) => ({
      label: item.name,
      href: index < path.length - 1 ? categoryHref(item.slug) : undefined,
    })),
  ];

  return (
    <Suspense fallback={<div className="page-loading">Loading products...</div>}>
      <CatalogListing
        mode="category"
        title={node.name}
        description={node.description}
        breadcrumbs={breadcrumbs}
        lockedCategory={node.slug}
        heroImage={node.imageUrl || null}
      />
    </Suspense>
  );
}
