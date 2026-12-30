import type { Metadata } from 'next';
import { cache } from 'react';
import { notFound } from 'next/navigation';
import ComboDetailClient from '../../../components/combos/ComboDetailClient';
import { publicComboService } from '../../../services/public/public-combo.service';
import { metaDescription, pageMetadata } from '../../../lib/seo';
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
  if (!combo) return { title: 'Combo offer | SanskarVirasat' };
  return pageMetadata({
    title: `${combo.name} | SanskarVirasat`,
    description: metaDescription(combo.description, `${combo.name}: buy together and save.`),
    path: `/combos/${encodeURIComponent(combo.slug || params.slug)}`,
    image: combo.imageUrl || combo.items?.find((item) => item.imageUrl)?.imageUrl,
    imageAlt: combo.name,
  });
}

export default async function ComboDetailPage({ params }: { params: { slug: string } }) {
  const { combo, gone } = await loadCombo(params.slug);
  // A real 404 status, so search engines drop an ended combo. The screen is the same as before.
  if (gone) notFound();
  return <ComboDetailClient slug={params.slug} initialCombo={combo} />;
}
