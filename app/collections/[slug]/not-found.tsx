import Link from 'next/link';
import StoreHeader from '../../../components/layout/StoreHeader';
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
    <main>
      <StoreHeader showSubNav />
      <div className="wrap page-loading">
        <h1>This collection is not available</h1>
        <p>It may have been renamed or is no longer on sale.</p>
        {collections.length > 0 && (
          <>
            <p>Browse one of our current collections:</p>
            <div className="btn-row" style={{ justifyContent: 'center', flexWrap: 'wrap' }}>
              {collections.map((item) => (
                <Link key={item.slug} className="btn primary" href={collectionHref(item.slug)}>{item.name}</Link>
              ))}
            </div>
          </>
        )}
        <div className="btn-row" style={{ justifyContent: 'center', flexWrap: 'wrap', marginTop: 12 }}>
          <Link className="btn ghost" href="/shop">Browse all products</Link>
          <Link className="btn ghost" href="/">Back to home</Link>
        </div>
      </div>
    </main>
  );
}
