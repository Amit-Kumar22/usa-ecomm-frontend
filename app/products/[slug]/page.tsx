import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { publicProductService } from '../../../services/public/public-product.service';
import ProductDetailClient from '../../../components/catalog/ProductDetailClient';
import type { ProductDetail, ProductSummary } from '../../../types/product.types';

export async function generateMetadata({ params }: { params: { slug: string } }): Promise<Metadata> {
  try {
    const product = await publicProductService.getBySlug(params.slug);
    const title = product.seoTitle || product.name;
    const description =
      product.seoDescription || product.shortDescription || product.description || '';
    const image = product.images?.find((img) => img.url)?.url;
    const imageAlt = product.images?.[0]?.altText || product.name;

    return {
      title,
      description,
      openGraph: {
        title,
        description,
        type: 'website',
        images: image ? [{ url: image, alt: imageAlt }] : undefined,
      },
      twitter: {
        card: 'summary_large_image',
        title,
        description,
        images: image ? [image] : undefined,
      },
    };
  } catch {
    return { title: 'Product | Bihar Basket' };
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

  let related: ProductSummary[] = [];
  try {
    const res = await publicProductService.related(params.slug);
    related = Array.isArray(res) ? res : [];
  } catch {
    related = [];
  }

  return <ProductDetailClient product={product} related={related} />;
}
