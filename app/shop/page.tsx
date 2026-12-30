import type { Metadata } from 'next';
import { Suspense } from 'react';
import CatalogListing from '../../components/catalog/CatalogListing';

export const metadata: Metadata = {
  title: 'Shop All Products | SanskarVirasat',
  description:
    'Browse authentic Bihari sweets, snacks, sattu, makhana and regional specialities delivered across the USA.',
};

export default function ShopPage() {
  return (
    <Suspense fallback={<div className="page-loading">Loading products...</div>}>
      <CatalogListing
        mode="shop"
        title="All Products"
        description="Explore our full collection of authentic Bihari foods, sweets and snacks."
        breadcrumbs={[{ label: 'Home', href: '/' }, { label: 'Shop' }]}
      />
    </Suspense>
  );
}
