'use client';

import React from 'react';
import { formatMoney } from '../../lib/admin-orders';
import type { OrderItem } from '../../types/admin-orders.types';

interface OrderItemsProps {
  items?: OrderItem[] | null;
}

export default function OrderItems({ items }: OrderItemsProps) {
  const list = Array.isArray(items) ? items : [];
  if (list.length === 0) {
    return <p className="orders-muted-note">No item information is available for this order.</p>;
  }

  return (
    <div className="orders-items-list">
      {list.map((item, index) => (
        <article className="orders-item" key={`${item.productId || item.sku || 'item'}-${index}`}>
          <div className="orders-item-title">
            <div>
              <h3>{item.productName || 'Product name unavailable'}</h3>
              {item.variantName && <span>{item.variantName}</span>}
            </div>
            <strong>{formatMoney(item.netAmount)}</strong>
          </div>
          <div className="orders-item-facts">
            <span><small>SKU</small>{item.sku || '—'}</span>
            <span><small>Quantity</small>{item.quantity ?? '—'}</span>
            <span><small>Unit price</small>{formatMoney(item.unitPrice)}</span>
            <span><small>Regular unit price</small>{formatMoney(item.regularUnitPrice)}</span>
            <span><small>Coupon discount</small>{formatMoney(item.couponDiscount)}</span>
            <span><small>Import duty</small>{formatMoney(item.importDuty)}</span>
            <span><small>Duty rate</small>{item.dutyRatePercent == null ? '—' : `${item.dutyRatePercent}%`}</span>
            <span><small>HS code</small>{item.hsCode || '—'}</span>
          </div>
        </article>
      ))}
    </div>
  );
}
