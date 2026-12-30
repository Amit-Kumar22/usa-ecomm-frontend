import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';
import { Suspense } from 'react';
import CatalogListing from '../../../components/catalog/CatalogListing';
import { publicProductService } from '../../../services/public/public-product.service';
import { collectionHref, findCollection, humanizeSlug } from '../../../lib/catalog';
import { metaDescription, pageMetadata } from '../../../lib/seo';
import type { HomeCollection } from '../../../types/product.types';

interface ResolvedCollection {
  collection: HomeCollection | null;
  exists: boolean;
}

async function resolveCollection(slug: string): Promise<ResolvedCollection> {
  let collection: HomeCollection | null = null;
  try {
    const home = await publicProductService.home();
    collection = findCollection(home?.collections, slug);
  } catch {
    collection = null;
  }
  if (collection) return { collection, exists: true };

  let exists = false;
  try {
    const res = await publicProductService.list({ collection: slug, page: 0, size: 1 });
    exists = (res?.totalElements ?? 0) > 0 || (res?.content?.length ?? 0) > 0;
  } catch {
    exists = false;
  }
  return { collection: null, exists };
}

export async function generateMetadata({ params }: { params: { slug: string } }): Promise<Metadata> {
  const { collection, exists } = await resolveCollection(params.slug);
  if (!exists) return { title: 'Collection | SanskarVirasat' };
  const name = collection?.name || humanizeSlug(params.slug);
  return pageMetadata({
    title: `${name} | SanskarVirasat`,
    description: metaDescription(collection?.description, `Shop the ${name} collection of authentic Bihari foods.`),
    path: collectionHref(collection?.slug || params.slug),
    image: collection?.imageUrl,
    imageAlt: name,
  });
}

export default async function CollectionPage({ params }: { params: { slug: string } }) {
  const { collection, exists } = await resolveCollection(params.slug);
  if (!exists) notFound();
  // An old or differently written link ("Haldi-Box", "haldi-box") opens the collection's own address.
  if (collection && collection.slug !== params.slug) redirect(collectionHref(collection.slug));

  const name = collection?.name || humanizeSlug(params.slug);

  return (
    <Suspense fallback={<div className="page-loading">Loading products...</div>}>
      <CatalogListing
        mode="collection"
        title={name}
        description={collection?.description}
        breadcrumbs={[
          { label: 'Home', href: '/' },
          { label: 'Shop', href: '/shop' },
          { label: name },
        ]}
        lockedCollection={params.slug}
        heroImage={collection?.imageUrl || null}
      />
    </Suspense>
  );
}
