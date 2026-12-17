'use client';

import Link from 'next/link';
import { Check, FolderTree, Layers } from 'lucide-react';

type CatalogSection = 'collections' | 'categories';

/**
 * Button-style links to the Collections and Categories pages.
 * The current section (if any) is shown as selected.
 */
export default function CatalogSwitcher({
  active,
  counts,
}: {
  active?: CatalogSection;
  counts?: Partial<Record<CatalogSection, number>>;
}) {
  const options: { key: CatalogSection; href: string; label: string; Icon: typeof Layers }[] = [
    { key: 'collections', href: '/admin/collections', label: 'Collections', Icon: Layers },
    { key: 'categories', href: '/admin/categories', label: 'Categories', Icon: FolderTree },
  ];

  return (
    <nav className="catalog-switcher" aria-label="Catalog sections">
      {options.map(({ key, href, label, Icon }) => {
        const selected = active === key;
        const count = counts?.[key];
        return (
          <Link
            key={key}
            href={href}
            className={`catalog-switch${selected ? ' is-selected' : ''}`}
            aria-current={selected ? 'page' : undefined}
          >
            {selected ? <Check size={14} aria-hidden="true" /> : <Icon size={14} aria-hidden="true" />}
            <span>{label}</span>
            {typeof count === 'number' && <span className="catalog-switch-count">{count}</span>}
          </Link>
        );
      })}
    </nav>
  );
}
