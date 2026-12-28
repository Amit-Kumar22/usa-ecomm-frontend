'use client';

import React from 'react';
import { X } from 'lucide-react';
import { boxInfo } from '../../../lib/admin-subscriptions';
import { formatDay, intervalLabel, subscriptionStatusInfo } from '../../../lib/subscriptions';
import type { AdminSubscription } from '../../../types/admin-subscription.types';
import type { CustomerInfo } from './useCustomers';

export default function SubscriptionDetailsModal({ subscription: s, customer, onClose }: { subscription: AdminSubscription; customer: CustomerInfo | null | undefined; onClose: () => void }) {
  const status = subscriptionStatusInfo(s.status);
  const cancelled = String(s.status).toUpperCase() === 'CANCELLED';
  const boxes = s.recentBoxes ?? [];
  return (
    <div className="modal-backdrop combo-modal-backdrop">
      <div className="modal combo-form-modal adm-sub-modal adm-ret-details" role="dialog" aria-modal="true" aria-labelledby="adm-sub-details-title">
        <div className="combo-modal-head">
          <h3 id="adm-sub-details-title">{s.planName || 'Subscription'} <span className={`badge ${status.tone}`}>{status.label}</span></h3>
          <button data-modal-close type="button" className="icon-btn combo-modal-close" onClick={onClose} aria-label="Close"><X size={16} /></button>
        </div>
        <div className="combo-modal-body">
          <dl className="combo-details-grid adm-gc-details-grid">
            <div><dt>Customer</dt><dd>{customer?.name || '—'}</dd></div>
            <div><dt>Email</dt><dd>{customer?.email || '—'}</dd></div>
            <div><dt>Interval</dt><dd>{intervalLabel(s.intervalDays) || '—'}</dd></div>
            <div><dt>Started</dt><dd>{formatDay(s.createdAt) || '—'}</dd></div>
            <div><dt>Next box</dt><dd>{(!cancelled && formatDay(s.nextBoxOn)) || '—'}</dd></div>
            <div><dt>{cancelled ? 'Cancelled' : 'Boxes so far'}</dt><dd>{cancelled ? formatDay(s.cancelledAt) || '—' : s.boxes ?? 0}</dd></div>
            {s.customerId && <div className="adm-ret-wide"><dt>Customer ID</dt><dd className="adm-ret-mono">{s.customerId}</dd></div>}
          </dl>
          <h4 className="adm-sub-subhead">Recent boxes</h4>
          {boxes.length === 0 ? <p className="combo-hint is-empty">No box has been prepared yet.</p> : (
            <div className="table-wrap">
              <table className="data-table adm-sub-boxes">
                <thead><tr><th>Box</th><th>Due</th><th>Status</th><th>Coupon</th><th>Items</th><th>Order</th></tr></thead>
                <tbody>
                  {boxes.map((box) => {
                    const info = boxInfo(box);
                    return (
                      <tr key={box.boxId}>
                        <td>{box.number ? `#${box.number}` : '—'}</td>
                        <td className="combo-nowrap">{formatDay(box.dueOn) || '—'}</td>
                        <td><span className={`badge ${info.tone}`}>{info.label}</span></td>
                        <td className="combo-nowrap">{box.couponCode || 'None'}{box.couponValidUntil && <small className="adm-sub-note adm-sub-block">until {formatDay(box.couponValidUntil)}</small>}</td>
                        <td className="combo-nowrap">{box.itemsAdded ?? 0} added{box.itemsMissing ? <small className="adm-sub-missing adm-sub-block">{box.itemsMissing} missing</small> : null}</td>
                        <td>{box.orderNumber || '—'}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
        <div className="combo-modal-foot"><button type="button" className="btn ghost" onClick={onClose}>Close</button></div>
      </div>
    </div>
  );
}
