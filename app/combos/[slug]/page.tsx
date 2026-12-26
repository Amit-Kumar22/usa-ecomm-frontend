import type { Metadata } from 'next';
import { cache } from 'react';
import ComboDetailClient from '../../../components/combos/ComboDetailClient';
import { publicComboService } from '../../../services/public/public-combo.service';
import type { Combo } from '../../../types/combo.types';

type Loaded = { combo: Combo | null; gone: boolean };

/** One request per render for metadata and page. 404 = ended/unavailable; other errors let the client retry. */
const loadCombo = cache(async (slug: string): Promise<Loaded> => {
  try {
    return { combo: await publicComboService.getComboBySlug(slug), gone: false };
  } catch (err) {
    return { combo: null, gone: (err as { status?: unknown })?.status === 404 };
  }
});

export async function generateMetadata({ params }: { params: { slug: string } }): Promise<Metadata> {
  const { combo } = await loadCombo(params.slug);
  if (!combo) return { title: 'Combo offer | Bihar Basket' };
  return {
    title: `${combo.name} | Bihar Basket`,
    description: combo.description || `${combo.name}: buy together and save.`,
    openGraph: combo.imageUrl ? { images: [{ url: combo.imageUrl, alt: combo.name }] } : undefined,
  };
}

export default async function ComboDetailPage({ params }: { params: { slug: string } }) {
  const { combo, gone } = await loadCombo(params.slug);
  return <ComboDetailClient slug={params.slug} initialCombo={combo} initialGone={gone} />;
}
