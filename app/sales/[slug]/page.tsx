import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { cache } from 'react';
import SaleDetailClient from '../../../components/sales/SaleDetailClient';
import { publicSaleService } from '../../../services/public/public-sale.service';
import type { Sale } from '../../../types/sale.types';

/** One request per render for both metadata and the page. null on 404; other errors are rethrown. */
const loadSale = cache(async (slug: string): Promise<Sale | null> => {
  try {
    return await publicSaleService.getPublicSaleBySlug(slug);
  } catch (err) {
    if ((err as { status?: unknown })?.status === 404) return null;
    throw err;
  }
});

export async function generateMetadata({ params }: { params: { slug: string } }): Promise<Metadata> {
  const sale = await loadSale(params.slug).catch(() => null);
  if (!sale) return { title: 'Sale | SanskarVirasat' };
  return {
    title: `${sale.name} | SanskarVirasat`,
    description: sale.description || `${sale.name}: limited-time prices on Bihari favourites.`,
    openGraph: sale.bannerUrl ? { images: [{ url: sale.bannerUrl, alt: sale.name }] } : undefined,
  };
}

export default async function SaleDetailPage({ params }: { params: { slug: string } }) {
  const sale = await loadSale(params.slug);
  if (!sale) notFound();
  return <SaleDetailClient initialSale={sale} />;
}
