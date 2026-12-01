import React from 'react';
import type { ProductStatus } from '../../../types/product.types';

export default function ProductStatusBadge({ status }: { status: ProductStatus | string }) {
  const s = (status || 'DRAFT').toUpperCase();
  if (s === 'ACTIVE') {
    return <span className="badge green">ACTIVE</span>;
  }
  if (s === 'ARCHIVED') {
    return (
      <span
        className="badge"
        style={{ background: '#eceae4', color: '#4b5563' }}
      >
        ARCHIVED
      </span>
    );
  }
  return <span className="badge saffron">DRAFT</span>;
}
