export type AddressType = 'HOME' | 'WORK' | 'OTHER';

export interface Address {
  addressType?: AddressType;
  city?: string;
  country?: string;
  createdAt?: string;
  defaultAddress?: boolean;
  fullName?: string;
  line1?: string;
  line2?: string;
  phone?: string;
  publicId: string;
  state?: string;
  updatedAt?: string;
  zip?: string;
}

export interface AddressRequest {
  addressType: AddressType;
  city: string;
  defaultAddress?: boolean;
  fullName: string;
  line1: string;
  line2?: string;
  phone: string;
  state: string;
  zip: string;
}

export interface AddressFormErrors {
  addressType?: string;
  city?: string;
  defaultAddress?: string;
  fullName?: string;
  line1?: string;
  line2?: string;
  phone?: string;
  state?: string;
  zip?: string;
}
