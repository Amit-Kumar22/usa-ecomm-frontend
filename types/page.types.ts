/**
 * The storefront content pages. The first five use the backend's original slugs; the four
 * added later use the slugs the backend was given for them (FAQ, SIZE_GUIDE, ...). Slugs are
 * sent exactly as the backend lists them; see pageSlugKey for how they are matched.
 */
export type PageSlug =
  | 'about'
  | 'shipping-policy'
  | 'refund-policy'
  | 'privacy-policy'
  | 'terms'
  | 'FAQ'
  | 'SIZE_GUIDE'
  | 'RETURNS_AND_EXCHANGES'
  | 'CONTACT';

export interface SupportedPageMeta {
  slug: PageSlug;
  defaultTitle: string;
  description: string;
}

export const SUPPORTED_PAGES: SupportedPageMeta[] = [
  {
    slug: 'about',
    defaultTitle: 'About Us',
    description: 'Our story, Bihar sourcing, and brand heritage.',
  },
  {
    slug: 'shipping-policy',
    defaultTitle: 'Shipping Policy',
    description: 'US delivery zones, dispatch times, and shipping rates.',
  },
  {
    slug: 'refund-policy',
    defaultTitle: 'Refund Policy',
    description: 'Returns, damaged items, and refund eligibility.',
  },
  {
    slug: 'privacy-policy',
    defaultTitle: 'Privacy Policy',
    description: 'How customer data is collected, used, and protected.',
  },
  {
    slug: 'terms',
    defaultTitle: 'Terms & Conditions',
    description: 'Store terms of service, orders, and legal notices.',
  },
  {
    slug: 'FAQ',
    defaultTitle: 'FAQ',
    description: 'Answers to common customer questions.',
  },
  {
    slug: 'SIZE_GUIDE',
    defaultTitle: 'Size Guide',
    description: 'Sizing and measurement help for apparel.',
  },
  {
    slug: 'RETURNS_AND_EXCHANGES',
    defaultTitle: 'Returns & Exchanges',
    description: 'How to return or exchange an item.',
  },
  {
    slug: 'CONTACT',
    defaultTitle: 'Contact',
    description: 'How customers can reach the store.',
  },
];

/**
 * Comparison key only (never sent to the API): matches a slug regardless of case and of
 * "_" vs "-", so "FAQ"/"faq" or "SIZE_GUIDE"/"size-guide" are recognised as the same page.
 */
export function pageSlugKey(slug: string): string {
  return slug.trim().toLowerCase().replace(/[\s_]+/g, '-');
}

export function getSupportedPageMeta(slug: string): SupportedPageMeta | undefined {
  const key = pageSlugKey(slug);
  return SUPPORTED_PAGES.find((p) => pageSlugKey(p.slug) === key);
}

export function isSupportedPageSlug(slug: string): boolean {
  return Boolean(getSupportedPageMeta(slug));
}

/** Pages in the fixed storefront order (About … Contact); pages not in the list keep their order at the end. */
export function sortPagesBySupportedOrder<T extends { slug: string }>(pages: T[]): T[] {
  const rank = (slug: string) => {
    const index = SUPPORTED_PAGES.findIndex((p) => pageSlugKey(p.slug) === pageSlugKey(slug));
    return index === -1 ? SUPPORTED_PAGES.length : index;
  };
  return pages
    .map((page, index) => ({ page, index }))
    .sort((a, b) => rank(a.page.slug) - rank(b.page.slug) || a.index - b.index)
    .map(({ page }) => page);
}

export interface AdminPageSummary {
  slug: PageSlug | string;
  title: string;
  exists: boolean;
  published: boolean;
  updatedAt?: string | null;
  publishedAt?: string | null;
}

export interface AdminPage {
  slug: PageSlug | string;
  title: string;
  body: string;
  seoTitle?: string | null;
  seoDescription?: string | null;
  published: boolean;
  publishedAt?: string | null;
  updatedAt?: string | null;
}

export interface AdminPageUpdateRequest {
  title: string;
  body: string;
  seoTitle?: string;
  seoDescription?: string;
  published: boolean;
}
