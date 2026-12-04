import React from 'react';
import Link from 'next/link';
import { ChevronRight, UtensilsCrossed } from 'lucide-react';
import type { CategoryNode } from '../../types/category.types';
import { categoryHref } from '../../lib/catalog';

function CategoryTreeItem({ node }: { node: CategoryNode }) {
  const hasChildren = Array.isArray(node.children) && node.children.length > 0;
  return (
    <li className="cat-tree-item">
      <Link href={categoryHref(node.slug)} className="cat-tree-link">
        <ChevronRight size={13} />
        <span>{node.name}</span>
      </Link>
      {hasChildren && (
        <ul className="cat-tree-children">
          {node.children.map((child) => (
            <CategoryTreeItem key={child.publicId || child.slug} node={child} />
          ))}
        </ul>
      )}
    </li>
  );
}

export default function CategoryBrowser({ categories }: { categories: CategoryNode[] }) {
  if (!categories || categories.length === 0) {
    return (
      <div className="listing-state">
        <b>No categories available</b>
        <span>Please check back soon.</span>
      </div>
    );
  }

  return (
    <div className="category-browser">
      {categories.map((category) => {
        const children = Array.isArray(category.children) ? category.children : [];
        return (
          <article className="category-browser-card" key={category.publicId || category.slug}>
            <Link href={categoryHref(category.slug)} className="category-browser-media">
              {category.imageUrl ? (
                <img src={category.imageUrl} alt={category.name} loading="lazy" />
              ) : (
                <span className="category-browser-fallback" aria-hidden>
                  <UtensilsCrossed size={26} strokeWidth={1.4} />
                </span>
              )}
              <span className="category-browser-title">{category.name}</span>
            </Link>
            <div className="category-browser-body">
              {category.description && <p className="category-browser-desc">{category.description}</p>}
              {children.length > 0 && (
                <ul className="cat-tree">
                  {children.map((child) => (
                    <CategoryTreeItem key={child.publicId || child.slug} node={child} />
                  ))}
                </ul>
              )}
              <Link href={categoryHref(category.slug)} className="text-link category-browser-cta">
                Shop {category.name}
              </Link>
            </div>
          </article>
        );
      })}
    </div>
  );
}
