import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { publicProductService } from '../../../services/public/public-product.service';
import ProductDetailClient from '../../../components/catalog/ProductDetailClient';

export async function generateMetadata({ params }: { params: { slug: string } }): Promise<Metadata> {
  try {
    const product = await publicProductService.getBySlug(params.slug);
    return {
      title: product.seoTitle || product.name,
      description: product.seoDescription || product.shortDescription || product.description || '',
    };
  } catch {
    return { title: 'Product' };
  }
}

export default async function ProductPage({ params }: { params: { slug: string } }) {
  let product;
  try {
    product = await publicProductService.getBySlug(params.slug);
  } catch {
    notFound();
  }
  let related: any[] = [];
  try {
    related = await publicProductService.related(params.slug);
  } catch {
    related = [];
  }
  if (!Array.isArray(related)) related = [];

  return <ProductDetailClient product={product} related={related} />;
}
