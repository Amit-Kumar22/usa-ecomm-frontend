import type { ProductSummary } from './product.types';

export interface SuggestedCategory {
  name: string;
  slug: string;
}

/** GET /api/v1/public/catalog/suggest */
export interface SearchSuggestions {
  query: string;
  /** Only when the API recognised a misspelling. */
  correctedQuery?: string;
  completions: string[];
  categories: SuggestedCategory[];
  products: ProductSummary[];
}
