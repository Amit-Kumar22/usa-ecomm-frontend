import type { MediaAsset } from './product.types';

export interface DirectUploadResponse extends MediaAsset {}

export interface PresignedUploadRequest {
  contentType: string;
  filename: string;
  sizeBytes: number;
}

export interface PresignedUploadResponse {
  assetId?: string;
  publicId?: string;
  uploadUrl?: string;
  url?: string;
  method?: string;
  headers?: Record<string, string>;
  fields?: Record<string, string>;
  key?: string;
  expiresIn?: number;
  asset?: MediaAsset;
}

export interface MediaCompleteResponse extends MediaAsset {}
