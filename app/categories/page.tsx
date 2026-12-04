import type { Metadata } from 'next';
import StoreHeader from '../../components/layout/StoreHeader';
import CategoryBrowser from '../../components/catalog/CategoryBrowser';
import { publicCategoryService } from '../../services/public/public-category.service';
import type { CategoryNode } from '../../types/category.types';

export const metadata: Metadata = {
  title: 'Shop by Category | Bihar Basket',
  description:
    'Explore authentic Bihari sweets, snacks, sattu, makhana and regional specialities by category.',
};

export default async function CategoriesPage() {
  let categories: CategoryNode[] = [];
  let error = '';
  try {
    const tree = await publicCategoryService.tree();
    categories = Array.isArray(tree) ? tree : [];
  } catch (err: unknown) {
    error = err instanceof Error ? err.message : 'Failed to load categories';
  }

  return (
    <main>
      <StoreHeader showSubNav />
      <section className="catalog-hero">
        <div className="wrap catalog-hero-inner">
          <p className="eyebrow">Browse</p>
          <h1>Shop by Category</h1>
          <p>Explore sweets, snacks, staples and regional specialities from Bihar.</p>
        </div>
      </section>
      <section className="wrap categories-page">
        {error ? (
          <div className="listing-state">
            <b>Could not load categories</b>
            <span>{error}</span>
          </div>
        ) : (
          <CategoryBrowser categories={categories} />
        )}
      </section>
    </main>
  );
}
