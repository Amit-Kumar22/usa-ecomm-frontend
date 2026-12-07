import type { Money } from './category.types';

export type ShippingServiceLevel = 'STANDARD' | 'EXPRESS';

export interface ShippingZoneRate {
  price: Money;
  serviceLevel: ShippingServiceLevel;
  upToWeightG: number;
}

export interface ShippingZone {
  active: boolean;
  code: string;
  name: string;
  publicId: string;
  rates: ShippingZoneRate[];
  states: string[];
}

export interface ShippingZoneRequest {
  active: boolean;
  code: string;
  name: string;
  states: string[];
}

export interface ShippingSlab {
  price: number;
  upToWeightG: number;
}

export interface ShippingSlabsRequest {
  slabs: ShippingSlab[];
}

export interface ShippingZoneFormValues {
  active: boolean;
  code: string;
  name: string;
  states: string[];
}

export interface RateSlabDraft {
  id: string;
  price: string;
  weight: string;
}

export interface RateSlabDraftErrors {
  price?: string;
  weight?: string;
}
