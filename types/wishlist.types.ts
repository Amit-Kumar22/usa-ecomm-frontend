import type { ProductSummary } from './product.types';

export interface WishlistEntry {
  addedAt: string;
  available: boolean;
  product: ProductSummary | null;
}

export interface WishlistPage {
  content: WishlistEntry[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
}
