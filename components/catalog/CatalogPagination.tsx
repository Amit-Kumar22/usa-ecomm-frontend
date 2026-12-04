'use client';

import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

interface CatalogPaginationProps {
  page: number;
  totalPages: number;
  totalElements: number;
  size: number;
  loading?: boolean;
  onPage: (page: number) => void;
  onSize: (size: number) => void;
}

function pageItems(page: number, totalPages: number): Array<number | 'ellipsis'> {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, i) => i);
  }
  const items: Array<number | 'ellipsis'> = [];
  const start = Math.max(1, page - 1);
  const end = Math.min(totalPages - 2, page + 1);
  items.push(0);
  if (start > 1) items.push('ellipsis');
  for (let i = start; i <= end; i += 1) items.push(i);
  if (end < totalPages - 2) items.push('ellipsis');
  items.push(totalPages - 1);
  return items;
}

export default function CatalogPagination({
  page,
  totalPages,
  totalElements,
  size,
  loading = false,
  onPage,
  onSize,
}: CatalogPaginationProps) {
  if (totalPages <= 0) return null;
  const safePage = Math.min(Math.max(0, page), totalPages - 1);

  return (
    <div className="catalog-pagination">
      <div className="pagination-info">
        Page <b>{safePage + 1}</b> of <b>{totalPages}</b> &middot; {totalElements} products
      </div>
      <div className="pagination-controls">
        <select
          value={size}
          onChange={(e) => onSize(Number(e.target.value))}
          aria-label="Products per page"
          className="pagination-size"
        >
          <option value={12}>12 / page</option>
          <option value={24}>24 / page</option>
          <option value={48}>48 / page</option>
        </select>
        <button
          type="button"
          className="btn ghost small"
          disabled={safePage <= 0 || loading}
          onClick={() => onPage(safePage - 1)}
          aria-label="Previous page"
        >
          <ChevronLeft size={15} /> Prev
        </button>
        <div className="page-numbers">
          {pageItems(safePage, totalPages).map((item, index) =>
            item === 'ellipsis' ? (
              <span key={`e-${index}`} className="page-ellipsis">&hellip;</span>
            ) : (
              <button
                key={item}
                type="button"
                className={`page-number${item === safePage ? ' active' : ''}`}
                onClick={() => onPage(item)}
                disabled={loading}
                aria-current={item === safePage ? 'page' : undefined}
              >
                {item + 1}
              </button>
            ),
          )}
        </div>
        <button
          type="button"
          className="btn ghost small"
          disabled={safePage + 1 >= totalPages || loading}
          onClick={() => onPage(safePage + 1)}
          aria-label="Next page"
        >
          Next <ChevronRight size={15} />
        </button>
      </div>
    </div>
  );
}
