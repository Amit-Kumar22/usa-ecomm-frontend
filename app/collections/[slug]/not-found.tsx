import PageNotFound from '../../../components/common/PageNotFound';
import { publicProductService } from '../../../services/public/public-product.service';
import { collectionHref } from '../../../lib/catalog';
import type { HomeCollection } from '../../../types/product.types';

/** A collection link that no longer leads anywhere: point to the collections that do exist. */
export default async function CollectionNotFound() {
  let collections: HomeCollection[] = [];
  try {
    collections = (await publicProductService.home())?.collections || [];
  } catch {
    collections = [];
  }

  return (
    <PageNotFound
      links={[
        ...collections.map((item) => ({ href: collectionHref(item.slug), label: item.name })),
        { href: '/shop', label: 'Browse products' },
      ]}
    />
  );
}
