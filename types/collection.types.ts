export interface AdminCollection {
  publicId: string;
  name: string;
  slug: string;
  description?: string;
  imageAssetId?: string | null;
  imageUrl?: string | null;
  productIds?: string[];
  products?: Array<{
    publicId: string;
    name: string;
    slug?: string;
    sku?: string | null;
    imageUrl?: string | null;
  }>;
  showOnHome?: boolean;
  sortOrder?: number;
  active?: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface CollectionRequest {
  active: boolean;
  description: string;
  imageAssetId: string | null;
  name: string;
  showOnHome: boolean;
  slug: string;
  sortOrder: number;
}

export interface CollectionProductsRequest {
  productIds: string[];
}
