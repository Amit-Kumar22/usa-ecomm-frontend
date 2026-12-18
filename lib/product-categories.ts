import type { AdminCategory, CategoryProductType } from '../types/category.types';
import type { ProductType } from '../types/product.types';

export function normalizeCategoryProductType(value?: CategoryProductType | null): ProductType | null {
  if (value === 'FOOD') return 'FOOD';
  if (value === 'APPAREL' || value === 'CLOTHING') return 'APPAREL';
  return null;
}

/** The product type a category is mapped to, inherited from the nearest mapped ancestor. */
export function getCategoryProductType(
  category: AdminCategory,
  categories: AdminCategory[],
): ProductType | null {
  let current: AdminCategory | undefined = category;
  const visited = new Set<string>();

  while (current && !visited.has(current.publicId)) {
    visited.add(current.publicId);
    const mappedType = normalizeCategoryProductType(current.productType);
    if (mappedType) return mappedType;
    current = current.parentId
      ? categories.find((candidate) => candidate.publicId === current?.parentId)
      : undefined;
  }

  return null;
}

/** "Parent / Child" label, stopping at ancestors of a different product type. */
export function categoryPath(
  category: AdminCategory,
  categories: AdminCategory[],
): string {
  const productType = getCategoryProductType(category, categories);
  const path = [category.name];
  let current: AdminCategory | undefined = category;
  const visited = new Set<string>([category.publicId]);

  while (current?.parentId) {
    const parent = categories.find((candidate) => candidate.publicId === current?.parentId);
    if (!parent || visited.has(parent.publicId) || !productType || getCategoryProductType(parent, categories) !== productType) break;
    visited.add(parent.publicId);
    path.unshift(parent.name);
    current = parent;
  }

  return path.join(' / ');
}
