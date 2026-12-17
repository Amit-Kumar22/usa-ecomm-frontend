export interface Money {
  amount: string;
  amountMinor: number;
  currency: string;
}

export type CategoryProductType = 'FOOD' | 'APPAREL' | 'CLOTHING';

export interface AdminCategory {
  publicId: string;
  name: string;
  slug: string;
  productType?: CategoryProductType | null;
  description?: string;
  parentId?: string | null;
  sortOrder?: number;
  active?: boolean;
  imageAssetId?: string | null;
  imageUrl?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface CategoryRequest {
  name: string;
  slug?: string;
  description?: string;
  parentId?: string | null;
  sortOrder?: number;
  active?: boolean;
  imageAssetId?: string | null;
}

export interface CategoryNode {
  publicId: string;
  slug: string;
  name: string;
  description?: string;
  imageUrl?: string | null;
  children: CategoryNode[];
}

export interface CategoryRef {
  name: string;
  slug: string;
}
