import type { Address, AddressFormErrors, AddressRequest, AddressType } from '../types/address.types';

export const ADDRESS_TYPE_OPTIONS: { value: AddressType; label: string }[] = [
  { value: 'HOME', label: 'Home' },
  { value: 'WORK', label: 'Work' },
  { value: 'OTHER', label: 'Other' },
];

export const US_PHONE_PATTERN = /^\+1[2-9]\d{2}[2-9]\d{6}$/;
export const US_ZIP_PATTERN = /^\d{5}(-\d{4})?$/;

const PO_BOX_PATTERN = /\b(?:p\.?\s*o\.?\s*box|post\s*office\s*box)\b/i;

export function addressTypeLabel(type?: AddressType | null): string {
  return ADDRESS_TYPE_OPTIONS.find((option) => option.value === type)?.label || 'Other';
}

export function normalizeUsPhone(value: string): string {
  const trimmed = value.trim();
  const digits = trimmed.replace(/\D/g, '');
  if (digits.length === 10) return `+1${digits}`;
  if (digits.length === 11 && digits.startsWith('1')) return `+${digits}`;
  return trimmed;
}

export function sortAddressesDefaultFirst(list: Address[]): Address[] {
  return [...list].sort(
    (a, b) => Number(Boolean(b.defaultAddress)) - Number(Boolean(a.defaultAddress)),
  );
}

export function toAddressRequest(address: Address): AddressRequest {
  return {
    addressType: address.addressType || 'HOME',
    city: address.city || '',
    defaultAddress: Boolean(address.defaultAddress),
    fullName: address.fullName || '',
    line1: address.line1 || '',
    line2: address.line2 || '',
    phone: address.phone || '',
    state: address.state || '',
    zip: address.zip || '',
  };
}

export function validateAddressForm(values: AddressRequest): AddressFormErrors {
  const errors: AddressFormErrors = {};
  const fullName = values.fullName.trim();
  const line1 = values.line1.trim();
  const line2 = (values.line2 || '').trim();
  const city = values.city.trim();
  const state = values.state.trim().toUpperCase();
  const zip = values.zip.trim();
  const phone = normalizeUsPhone(values.phone);

  if (!fullName) errors.fullName = 'Full name is required.';
  else if (fullName.length > 120) errors.fullName = 'Full name must be 120 characters or fewer.';

  if (!phone) errors.phone = 'Phone number is required.';
  else if (!US_PHONE_PATTERN.test(phone)) {
    errors.phone = 'Enter a valid US phone number, for example +14155550123.';
  }

  if (!line1) errors.line1 = 'Street address is required.';
  else if (line1.length > 100) errors.line1 = 'Street address must be 100 characters or fewer.';
  else if (PO_BOX_PATTERN.test(line1)) {
    errors.line1 = 'PO Box addresses are not supported. Please enter a street address.';
  }

  if (line2.length > 100) errors.line2 = 'Address line 2 must be 100 characters or fewer.';
  else if (line2 && PO_BOX_PATTERN.test(line2)) {
    errors.line2 = 'PO Box addresses are not supported. Please enter a street address.';
  }

  if (!city) errors.city = 'City is required.';
  else if (city.length > 64) errors.city = 'City must be 64 characters or fewer.';

  if (!state) errors.state = 'Select a shippable US state.';
  else if (!/^[A-Z]{2}$/.test(state)) errors.state = 'Enter a valid two-letter state code.';

  if (!zip) errors.zip = 'ZIP code is required.';
  else if (!US_ZIP_PATTERN.test(zip)) errors.zip = 'Enter a valid 5-digit ZIP or ZIP+4 code.';

  if (!ADDRESS_TYPE_OPTIONS.some((option) => option.value === values.addressType)) {
    errors.addressType = 'Select an address type.';
  }

  return errors;
}

export function hasAddressErrors(errors: AddressFormErrors): boolean {
  return Object.keys(errors).length > 0;
}

export function mergeSavedAddress(
  list: Address[],
  saved: Address,
  mode: 'create' | 'edit',
): Address[] {
  const exists = list.some((address) => address.publicId === saved.publicId);
  let next = mode === 'edit' && exists
    ? list.map((address) => (address.publicId === saved.publicId ? saved : address))
    : [...list, saved];

  if (saved.defaultAddress) {
    next = next.map((address) => (
      address.publicId === saved.publicId ? address : { ...address, defaultAddress: false }
    ));
  }

  return sortAddressesDefaultFirst(next);
}

export function markDefaultAddress(list: Address[], publicId: string): Address[] {
  return sortAddressesDefaultFirst(
    list.map((address) => ({
      ...address,
      defaultAddress: address.publicId === publicId,
    })),
  );
}

export function addressErrorMessage(error: unknown, fallback: string): string {
  const status = typeof (error as { status?: unknown })?.status === 'number'
    ? (error as { status: number }).status
    : undefined;
  const message = error instanceof Error
    ? error.message.trim()
    : typeof (error as { message?: unknown })?.message === 'string'
      ? String((error as { message: string }).message).trim()
      : '';

  if (message.includes('ACCOUNT_BLOCKED')) {
    return 'Your account is blocked. Please contact support to manage delivery addresses.';
  }
  if (status === 401) return 'Please sign in again to manage your delivery addresses.';
  if (status === 404) return 'This address could not be found. Refresh the page and try again.';
  if (status === 403) {
    return message && !/^forbidden$/i.test(message)
      ? message
      : 'You do not have permission to manage this address.';
  }
  if (status === 400 || status === 422) {
    return message || 'Please check the address details and try again.';
  }
  if (/failed to fetch|networkerror|load failed/i.test(message)) {
    return 'We could not reach the server. Check your connection and try again.';
  }
  return message || fallback;
}
