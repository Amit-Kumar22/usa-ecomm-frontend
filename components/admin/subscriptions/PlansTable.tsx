'use client';

import React from 'react';
import { CirclePause, CirclePlay, Edit3, PackageOpen } from 'lucide-react';
import AdminRowActions from '../AdminRowActions';
import { intervalLabel, planDiscount } from '../../../lib/subscriptions';
import type { AdminSubscriptionPlan } from '../../../types/admin-subscription.types';
import type { VariantLookup } from './useVariantInfo';

interface Props {
  canManage: boolean;
  plans: AdminSubscriptionPlan[] | null;
  loading: boolean;
  variants: VariantLookup;
  busyId: string | null;
  onView: (plan: AdminSubscriptionPlan) => void;
  onEdit: (plan: AdminSubscriptionPlan) => void;
  onToggle: (plan: AdminSubscriptionPlan) => void;
}

const COLS = 8;

export default function PlansTable({ canManage, plans, loading, variants, busyId, onView, onEdit, onToggle }: Props) {
  /** "Thekua × 2, Sattu × 1 +1 more"; empty until the names are known. */
  const itemNames = (plan: AdminSubscriptionPlan) => {
    const items = plan.items ?? [];
    const named = items.map((item) => ({ quantity: item.quantity, info: variants.get(item.variantId) })).filter((item) => item.info).slice(0, 2);
    if (!named.length) return '';
    const more = items.length - named.length;
    return named.map((item) => `${item.info?.productName} × ${item.quantity}`).join(', ') + (more > 0 ? ` +${more} more` : '');
  };

  return (
    <div className="table-wrap" aria-busy={loading}>
      <table className="data-table combo-table adm-rw-table adm-gc-table adm-sub-table">
        <thead><tr><th>Image</th><th>Plan Name</th><th>Description</th><th>Interval</th><th>Discount</th><th>Products Included</th><th>Status</th><th className="text-right">Actions</th></tr></thead>
        <tbody>
          {!plans ? (
            Array.from({ length: 3 }, (_, i) => <tr key={i} aria-hidden="true">{Array.from({ length: COLS }, (__, j) => <td key={j}><span className="skeleton adm-ret-skel" /></td>)}</tr>)
          ) : plans.length === 0 ? (
            <tr><td colSpan={COLS} className="muted combo-table-state"><PackageOpen size={22} aria-hidden="true" /><div>No subscription plans yet.{canManage && ' Create the first one.'}</div></td></tr>
          ) : plans.map((plan) => {
            const count = plan.items?.length ?? 0;
            const discount = planDiscount(plan.discountPercent);
            const busy = busyId === plan.planId;
            return (
              <tr key={plan.planId} className={loading || busy ? 'adm-ret-row-loading' : undefined}>
                <td data-label="Image">{plan.imageUrl ? <img src={plan.imageUrl} alt="" className="combo-thumb" /> : <span className="combo-thumb combo-thumb-empty" aria-label="No image"><PackageOpen size={15} /></span>}</td>
                <td data-label="Plan Name" className="adm-gc-name">{plan.name}</td>
                <td data-label="Description"><span className="adm-sub-desc" title={plan.description || undefined}>{plan.description || '—'}</span></td>
                <td data-label="Interval" className="combo-nowrap">{intervalLabel(plan.intervalDays) || '—'}</td>
                <td data-label="Discount" className="combo-nowrap">{discount ? `${discount}%` : 'None'}</td>
                <td data-label="Products Included"><span className="adm-sub-products">{count} product{count === 1 ? '' : 's'}<small>{itemNames(plan)}</small></span></td>
                <td data-label="Status"><span className={`badge ${plan.active ? 'green' : 'gray'}`}>{plan.active ? 'Active' : 'Inactive'}</span></td>
                <td data-label="Actions">
                  <AdminRowActions
                    view={{ onClick: () => onView(plan), ariaLabel: `View ${plan.name}` }}
                    menuLabel={`More actions for ${plan.name}`}
                    items={[
                      { label: 'Edit', icon: <Edit3 size={14} />, onClick: () => onEdit(plan), disabled: busy, hidden: !canManage },
                      plan.active
                        ? { label: 'Deactivate', icon: <CirclePause size={14} />, danger: true, onClick: () => onToggle(plan), disabled: busy, hidden: !canManage }
                        : { label: 'Activate', icon: <CirclePlay size={14} />, onClick: () => onToggle(plan), disabled: busy, hidden: !canManage },
                    ]}
                  />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
