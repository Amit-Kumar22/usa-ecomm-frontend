'use client';

import React from 'react';
import { Package } from 'lucide-react';
import { formatMoney, preorderBadge } from '../../lib/admin-orders';
import { formatShipsOn } from '../../hooks/use-preorders';
import type { Money, OrderItem, PreorderHold } from '../../types/admin-orders.types';

interface OrderItemsProps {
  items?: OrderItem[] | null;
  /** Pre-order hold by variantId (only lines that were pre-ordered). */
  preorders?: Record<string, PreorderHold>;
  /** Product image by productId. */
  images?: Record<string, string>;
}

function minor(m?: Money | null): number {
  if (!m) return 0;
  if (typeof m.amountMinor === 'number' && Number.isFinite(m.amountMinor)) return m.amountMinor;
  const n = Number(m.amount);
  return Number.isFinite(n) ? Math.round(n * 100) : 0;
}

/** True when the backend reports a saving above zero (discount lines are shown only then). */
export function hasSaving(m?: Money | null): boolean {
  return minor(m) > 0;
}

/** A saving as −amount, whatever sign the API uses; "—" when missing. */
export function formatSaving(m?: Money | null): string {
  if (!m) return '—';
  const value = minor(m);
  if (value === 0) return formatMoney(m);
  const abs = Math.abs(value);
  return `−${formatMoney({ ...m, amount: (abs / 100).toFixed(2), amountMinor: abs })}`;
}

export default function OrderItems({ items, preorders = {}, images = {} }: OrderItemsProps) {
  const list = Array.isArray(items) ? items : [];
  if (list.length === 0) {
    return <p className="orders-muted-note">No item information is available for this order.</p>;
  }

  return (
    <div className="orders-items-list">
      {list.map((item, index) => {
        const hold = item.variantId ? preorders[item.variantId] : undefined;
        const badge = hold ? preorderBadge(hold.status) : null;
        const imageUrl = item.productId ? images[item.productId] : undefined;
        const comboSaving = minor(item.comboDiscount) > 0;
        return (
          <article className="orders-item admin-order-item" key={`${item.variantId || item.productId || item.sku || 'item'}-${index}`}>
            <div className="admin-order-item-image" aria-hidden="true">
              <Package size={20} />
              {imageUrl && (
                <img
                  src={imageUrl}
                  alt=""
                  onError={(event) => { event.currentTarget.style.display = 'none'; }}
                />
              )}
            </div>
            <div className="admin-order-item-body">
              <div className="orders-item-title">
                <div>
                  <h3>{item.productName || 'Product name unavailable'}</h3>
                  {item.variantName && <span>{item.variantName}</span>}
                  {/* Compact summary: the facts grid below is hidden in the compact drawer layout. */}
                  <span className="admin-order-item-meta">
                    Qty {item.quantity ?? '—'} · {formatMoney(item.unitPrice)} each
                    {comboSaving && <> · <b className="admin-order-item-saving">Combo {formatSaving(item.comboDiscount)}</b></>}
                  </span>
                  {badge && (
                    <span className={`badge ${badge.tone} admin-order-item-badge`}>
                      {badge.label}
                      {hold?.shipsOn ? ` · ships ${formatShipsOn(hold.shipsOn)}` : ''}
                    </span>
                  )}
                </div>
                <strong title="Line value after all discounts">{formatMoney(item.netAmount)}</strong>
              </div>
              <div className="orders-item-facts">
                <span><small>SKU</small>{item.sku || '—'}</span>
                <span><small>Quantity</small>{item.quantity ?? '—'}</span>
                <span><small>Unit price</small>{formatMoney(item.unitPrice)}</span>
                <span><small>Regular unit price</small>{formatMoney(item.regularUnitPrice)}</span>
                <span className={comboSaving ? 'admin-order-item-saving' : undefined}><small>Combo discount</small>{formatSaving(item.comboDiscount)}</span>
                <span><small>Coupon discount</small>{formatSaving(item.couponDiscount)}</span>
                <span><small>Import duty</small>{formatMoney(item.importDuty)}</span>
                <span><small>Duty rate</small>{item.dutyRatePercent == null ? '—' : `${item.dutyRatePercent}%`}</span>
                <span><small>HS code</small>{item.hsCode || '—'}</span>
              </div>
            </div>
          </article>
        );
      })}
    </div>
  );
}
