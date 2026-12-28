import type { CategoryNode, Money } from '../types/category.types';
import type { Banner } from '../types/product.types';
import type { StockStatus } from '../types/variant.types';

export function moneyNumber(m?: Money | null): number | null {
  if (!m) return null;
  if (typeof m.amountMinor === 'number' && Number.isFinite(m.amountMinor)) {
    return m.amountMinor / 100;
  }
  const n = Number(m.amount);
  return Number.isFinite(n) ? n : null;
}

export function formatMoney(m?: Money | null): string {
  if (!m) return '';
  const n = moneyNumber(m);
  const value = n !== null ? n.toFixed(2) : String(m.amount ?? '');
  return m.currency && m.currency !== 'USD' ? `${m.currency} ${value}` : `$${value}`;
}

export function discountPercent(price?: Money | null, compare?: Money | null): number {
  const p = moneyNumber(price);
  const c = moneyNumber(compare);
  if (p === null || c === null || c <= p || c <= 0) return 0;
  return Math.round(((c - p) / c) * 100);
}

/** What the customer saves against the compare-at price; null when there is no saving. */
export function moneySaved(price?: Money | null, compare?: Money | null): Money | null {
  const p = moneyNumber(price);
  const c = moneyNumber(compare);
  if (!compare || p === null || c === null || c <= p) return null;
  const minor = Math.round((c - p) * 100);
  return { ...compare, amountMinor: minor, amount: (minor / 100).toFixed(2) };
}

export function stockLabel(status?: StockStatus | string | null): string {
  switch (status) {
    case 'IN_STOCK':
      return 'In stock';
    case 'LOW_STOCK':
      return 'Low stock';
    case 'OUT_OF_STOCK':
      return 'Out of stock';
    default:
      return '';
  }
}

export type BadgeTone = 'green' | 'saffron' | 'red' | 'blue' | 'gray';

export function stockTone(status?: StockStatus | string | null): BadgeTone {
  switch (status) {
    case 'IN_STOCK':
      return 'green';
    case 'LOW_STOCK':
      return 'saffron';
    case 'OUT_OF_STOCK':
      return 'red';
    default:
      return 'gray';
  }
}

export interface FlatCategory {
  publicId: string;
  slug: string;
  name: string;
  depth: number;
  node: CategoryNode;
}

export function flattenCategories(nodes: CategoryNode[] | null | undefined, depth = 0): FlatCategory[] {
  const out: FlatCategory[] = [];
  for (const node of nodes || []) {
    if (!node) continue;
    out.push({ publicId: node.publicId, slug: node.slug, name: node.name, depth, node });
    if (node.children && node.children.length > 0) {
      out.push(...flattenCategories(node.children, depth + 1));
    }
  }
  return out;
}

export function findCategoryPath(
  nodes: CategoryNode[] | null | undefined,
  slug: string,
): CategoryNode[] {
  for (const node of nodes || []) {
    if (!node) continue;
    if (node.slug === slug) return [node];
    if (node.children && node.children.length > 0) {
      const path = findCategoryPath(node.children, slug);
      if (path.length > 0) return [node, ...path];
    }
  }
  return [];
}

export function categoryHref(slug: string): string {
  return `/categories/${encodeURIComponent(slug)}`;
}

export function collectionHref(slug: string): string {
  return `/collections/${encodeURIComponent(slug)}`;
}

export interface BannerLink {
  href: string;
  external: boolean;
}

/** Loose key for matching a collection: "Haldi-Box", "haldi box" and "haldibox" agree. */
function collectionKey(value: string | null | undefined): string {
  return (value || '').toLowerCase().replace(/[^a-z0-9]+/g, '');
}

/** The collection a slug or name refers to: exact slug first, then slug or name ignoring case and punctuation. */
export function findCollection<T extends { slug: string; name?: string }>(collections: T[] | null | undefined, target: string): T | null {
  const list = collections || [];
  const wanted = target.trim();
  if (!wanted) return null;
  const exact = list.find((item) => item.slug === wanted);
  if (exact) return exact;
  const key = collectionKey(wanted);
  if (!key) return null;
  return list.find((item) => collectionKey(item.slug) === key || collectionKey(item.name) === key) || null;
}

/** collections: when given, a COLLECTION banner links to the matching collection's current slug. */
export function bannerLink(banner?: Banner | null, collections?: { slug: string; name?: string }[] | null): BannerLink | null {
  if (!banner || !banner.linkType || banner.linkType === 'NONE') return null;
  const target = (banner.linkTarget || '').trim();
  if (!target) return null;
  switch (banner.linkType) {
    case 'COLLECTION':
      return { href: collectionHref(findCollection(collections, target)?.slug || target), external: false };
    case 'CATEGORY':
      return { href: categoryHref(target), external: false };
    case 'PRODUCT':
      return { href: `/products/${encodeURIComponent(target)}`, external: false };
    case 'URL':
      return { href: target, external: /^https?:\/\//i.test(target) };
    default:
      return null;
  }
}

export function humanizeSlug(slug: string): string {
  return slug
    .replace(/[-_]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

export function clampQuantity(value: number, max?: number | null): number {
  const lower = Math.max(1, Math.floor(Number.isFinite(value) ? value : 1));
  if (max !== null && max !== undefined && max > 0) return Math.min(lower, max);
  return lower;
}
