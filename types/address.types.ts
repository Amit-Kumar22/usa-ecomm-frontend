export type AddressType = 'HOME' | 'WORK' | 'OTHER';

/** USPS check result, as the backend reports it. */
export type AddressVerificationStatus =
  | 'VERIFIED'
  | 'NEEDS_UNIT'
  | 'BAD_UNIT'
  | 'NOT_FOUND'
  | 'UNAVAILABLE'
  | 'NOT_CHECKED';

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
  /** When USPS last checked it. */
  verificationCheckedAt?: string;
  /** Notes from the check, e.g. "Business address". */
  verificationNotes?: string;
  verificationStatus?: AddressVerificationStatus | string;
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

/** GET /api/v1/public/zip/{zip}. `found` and `shippable` are independent. */
export interface ZipLookup {
  city?: string;
  /** False when unknown, or when the lookup is off or unavailable. */
  found?: boolean;
  /** We deliver to this state. */
  shippable?: boolean;
  state?: string;
  zip?: string;
}

/** POST /api/v1/me/addresses/verify body: the address lines only. */
export interface AddressVerifyRequest {
  city: string;
  line1: string;
  line2?: string;
  state: string;
  zip: string;
}

/** An address's lines, as USPS returns them. */
export interface AddressLines {
  city?: string;
  line1?: string;
  line2?: string;
  state?: string;
  zip?: string;
}

/** POST /api/v1/me/addresses/verify response: what USPS said about an address. */
export interface AddressVerification {
  business?: boolean;
  /** True when the suggestion differs from what was typed (more than an added ZIP+4). */
  changed?: boolean;
  /** The address as typed, tidied. */
  entered?: AddressLines | null;
  /** Short text to show the customer. */
  message?: string | null;
  notes?: string[] | null;
  privateMailbox?: boolean;
  status?: AddressVerificationStatus | string;
  /** USPS's standard form; empty when USPS did not find the building. */
  suggested?: AddressLines | null;
  vacant?: boolean;
  /** Saving this address would be refused (admin setting). */
  wouldBeRejected?: boolean;
}
