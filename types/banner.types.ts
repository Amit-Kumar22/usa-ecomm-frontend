export interface AdminBanner {
  active: boolean;
  createdAt?: string;
  endsAt?: string | null;
  imageAssetId?: string | null;
  imageUrl?: string | null;
  linkTarget?: string | null;
  linkType?: 'NONE' | 'PRODUCT' | 'CATEGORY' | 'COLLECTION' | 'URL';
  live?: boolean;
  placement?: 'HOME_HERO' | 'HOME_STRIP';
  publicId: string;
  sortOrder?: number;
  startsAt?: string | null;
  subtitle?: string;
  title?: string;
  updatedAt?: string;
}

export interface BannerRequest {
  active?: boolean;
  endsAt?: string | null;
  imageAssetId?: string | null;
  linkTarget?: string | null;
  linkType?: 'NONE' | 'PRODUCT' | 'CATEGORY' | 'COLLECTION' | 'URL';
  placement?: 'HOME_HERO' | 'HOME_STRIP';
  sortOrder?: number;
  startsAt?: string | null;
  subtitle?: string;
  title?: string;
}
