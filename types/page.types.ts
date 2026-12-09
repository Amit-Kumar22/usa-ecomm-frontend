export type PageSlug =
  | 'about'
  | 'shipping-policy'
  | 'refund-policy'
  | 'privacy-policy'
  | 'terms';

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
];

export function isSupportedPageSlug(slug: string): slug is PageSlug {
  return SUPPORTED_PAGES.some((p) => p.slug === slug);
}

export function getSupportedPageMeta(slug: string): SupportedPageMeta | undefined {
  return SUPPORTED_PAGES.find((p) => p.slug === slug);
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
