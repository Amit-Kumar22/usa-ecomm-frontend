/** Slugs of products a signed-out visitor opened, newest first. Never written for a signed-in customer. */
const KEY = 'recentlyViewedProducts';
/** The most slugs the API takes in one request. */
const MAX_SLUGS = 20;
const MAX_SLUG_LENGTH = 120;

/** Commas separate slugs in the by-slugs request, so they can never be part of one. */
function isSlug(value: unknown): value is string {
  return typeof value === 'string' && value.length > 0 && value.length <= MAX_SLUG_LENGTH && !/[\s,]/.test(value);
}

function write(slugs: string[]) {
  try {
    if (slugs.length > 0) localStorage.setItem(KEY, JSON.stringify(slugs));
    else localStorage.removeItem(KEY);
  } catch {
    // Storage is full or blocked: browsing goes on without a history.
  }
}

export function getGuestSlugs(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(KEY) || '[]');
    return Array.isArray(saved) ? Array.from(new Set(saved.filter(isSlug))).slice(0, MAX_SLUGS) : [];
  } catch {
    return [];
  }
}

export function addGuestSlug(slug?: string | null) {
  const value = slug?.trim();
  if (typeof window === 'undefined' || !isSlug(value)) return;
  write([value, ...getGuestSlugs().filter((saved) => saved !== value)].slice(0, MAX_SLUGS));
}

/** Removes only these slugs, so one another tab saved in the meantime is kept. */
export function removeGuestSlugs(slugs: string[]) {
  if (typeof window === 'undefined') return;
  write(getGuestSlugs().filter((saved) => !slugs.includes(saved)));
}

export function clearGuestSlugs() {
  if (typeof window === 'undefined') return;
  write([]);
}
