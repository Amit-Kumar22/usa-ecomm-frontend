'use client';

import React from 'react';
import { Edit3, X } from 'lucide-react';
import { formatMoney } from '../../../lib/catalog';
import { intervalLabel, planDiscount } from '../../../lib/subscriptions';
import type { AdminSubscriptionPlan } from '../../../types/admin-subscription.types';
import { useVariantImages, type VariantLookup } from './useVariantInfo';

interface Props {
  plan: AdminSubscriptionPlan;
  token: string | null;
  variants: VariantLookup;
  onClose: () => void;
  /** Left out for staff who only view. */
  onEdit?: () => void;
}

export default function PlanDetailsModal({ plan, token, variants, onClose, onEdit }: Props) {
  const items = (plan.items ?? []).map((item) => ({ ...item, info: variants.get(item.variantId) }));
  const images = useVariantImages(items.map((item) => ({ variantId: item.variantId, sku: item.info?.sku })), token);
  const discount = planDiscount(plan.discountPercent);
  return (
    <div className="modal-backdrop combo-modal-backdrop">
      <div className="modal combo-form-modal adm-sub-modal adm-ret-details" role="dialog" aria-modal="true" aria-labelledby="adm-sub-plan-title">
        <div className="combo-modal-head">
          <h3 id="adm-sub-plan-title">{plan.name} <span className={`badge ${plan.active ? 'green' : 'gray'}`}>{plan.active ? 'Active' : 'Inactive'}</span></h3>
          <button data-modal-close type="button" className="icon-btn combo-modal-close" onClick={onClose} aria-label="Close"><X size={16} /></button>
        </div>
        <div className="combo-modal-body">
          {(plan.imageUrl || plan.description) && (
            <div className="combo-details-top">
              {plan.imageUrl && <img src={plan.imageUrl} alt="" className="combo-details-image adm-sub-image" />}
              {plan.description && <p className="combo-details-desc adm-ret-pre">{plan.description}</p>}
            </div>
          )}
          <dl className="combo-details-grid">
            <div><dt>Interval</dt><dd>{intervalLabel(plan.intervalDays) || '—'}</dd></div>
            <div><dt>Discount</dt><dd>{discount ? `${discount}%` : 'None'}</dd></div>
            <div><dt>Items today</dt><dd>{plan.itemsPrice ? formatMoney(plan.itemsPrice) : '—'}</dd></div>
            <div><dt>Box price today</dt><dd className="combo-strong">{plan.boxPrice ? formatMoney(plan.boxPrice) : '—'}</dd></div>
          </dl>
          <h4 className="adm-sub-subhead">Products in each box <span>{items.length}</span></h4>
          <table className="data-table adm-sub-items is-view">
            <thead><tr><th>Product</th><th>Variant</th><th>Quantity</th></tr></thead>
            <tbody>
              {items.map((item) => (
                <tr key={item.variantId}>
                  <td><div className="combo-item-cell">{images[item.variantId] ? <img src={images[item.variantId] as string} alt="" className="combo-thumb" /> : <span className="combo-thumb combo-thumb-empty" aria-hidden="true" />}{item.info === undefined ? <span className="skeleton adm-ret-skel" /> : <span>{item.info?.productName ?? 'Unknown product'}</span>}</div></td>
                  <td>{item.info === undefined ? <span className="skeleton adm-ret-skel" /> : item.info ? <>{item.info.variantName}<small className="adm-sub-note"> {item.info.sku}</small></> : <span className="adm-sub-id">{item.variantId}</span>}</td>
                  <td>{item.quantity}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="combo-modal-foot">
          <button type="button" className="btn ghost" onClick={onClose}>Close</button>
          {onEdit && <button type="button" className="btn primary" onClick={onEdit}><Edit3 size={14} /> Edit</button>}
        </div>
      </div>
    </div>
  );
}
