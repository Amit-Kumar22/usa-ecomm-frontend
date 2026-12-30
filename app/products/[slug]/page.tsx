import type { Metadata } from 'next';
import { Suspense } from 'react';
import { notFound } from 'next/navigation';
import { publicProductService } from '../../../services/public/public-product.service';
import ProductDetailClient from '../../../components/catalog/ProductDetailClient';
import ProductBlogPosts from '../../../components/blog/ProductBlogPosts';
import { ProductBlogSkeleton } from '../../../components/blog/ProductBlogSection';
import JsonLd from '../../../components/seo/JsonLd';
import { metaDescription, pageMetadata } from '../../../lib/seo';
import { publicSeoService } from '../../../services/public/public-seo.service';
import type { ProductDetail, ProductSummary } from '../../../types/product.types';

export async function generateMetadata({ params }: { params: { slug: string } }): Promise<Metadata> {
  try {
    const product = await publicProductService.getBySlug(params.slug);
    const image = product.images?.find((img) => img.url);

    return pageMetadata({
      title: product.seoTitle || product.name,
      description: metaDescription(product.seoDescription, product.shortDescription, product.description),
      path: `/products/${encodeURIComponent(product.slug || params.slug)}`,
      image: image?.url,
      imageAlt: image?.altText || product.name,
    });
  } catch {
    return { title: 'Product | SanskarVirasat' };
  }
}

export default async function ProductPage({ params }: { params: { slug: string } }) {
  let product: ProductDetail | null = null;
  try {
    product = await publicProductService.getBySlug(params.slug);
  } catch {
    product = null;
  }
  if (!product) notFound();

  // Both are extras: the page renders without either when it fails.
  const [related, structuredData] = await Promise.all([
    publicProductService.related(params.slug)
      .then((res): ProductSummary[] => (Array.isArray(res) ? res : []))
      .catch((): ProductSummary[] => []),
    publicSeoService.getProductStructuredData(product.slug || params.slug),
  ]);

  return (
    <>
      <JsonLd json={structuredData} />
      <ProductDetailClient
        product={product}
        related={related}
        blogPosts={(
          <Suspense fallback={<ProductBlogSkeleton />}>
            <ProductBlogPosts slug={product.slug || params.slug} />
          </Suspense>
        )}
      />
    </>
  );
}
