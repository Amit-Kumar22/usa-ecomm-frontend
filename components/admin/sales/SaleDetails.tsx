'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Edit3, ExternalLink, Loader2, OctagonX, X } from 'lucide-react';
import { adminSaleService } from '../../../services/admin/admin-sale.service';
import { formatSaleDateTime, percentOffLabel, saleHref } from '../../../lib/sales';
import { adminSaleError, saleActions } from '../../../lib/admin-sales';
import type { Sale } from '../../../types/sale.types';
import SaleStatusBadge from './SaleStatusBadge';
import { useBodyScrollLock } from '../../../hooks/use-body-scroll-lock';

interface SaleDetailsProps {
  open: boolean;
  saleId: string | null;
  token: string | null;
  onClose: () => void;
  onEdit: (sale: Sale) => void;
  onStop: (sale: Sale) => void;
}

export default function SaleDetails({ open, saleId, token, onClose, onEdit, onStop }: SaleDetailsProps) {
  const [sale, setSale] = useState<Sale | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const seq = useRef(0);
  useBodyScrollLock(open);

  const load = useCallback(async (id: string) => {
    const mine = ++seq.current;
    setLoading(true);
    setError('');
    setSale(null);
    try {
      const res = await adminSaleService.getAdminSaleById(id, token);
      if (mine === seq.current) setSale(res);
    } catch (err) {
      if (mine === seq.current) setError(adminSaleError(err, 'Failed to load the sale.'));
    } finally {
      if (mine === seq.current) setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    if (open && saleId) void load(saleId);
  }, [open, saleId, load]);

  if (!open) return null;

  const actions = sale ? saleActions(sale) : { edit: false, stop: false };
  const status = String(sale?.status || '').toUpperCase();
  const products = sale?.products ?? [];

  return (
    <div className="modal-backdrop combo-modal-backdrop" onClick={onClose}>
      <div className="modal combo-form-modal combo-details-modal" role="dialog" aria-modal="true" aria-labelledby="sale-details-title" onClick={(e) => e.stopPropagation()}>
        <div className="combo-modal-head">
          <h3 id="sale-details-title">{sale ? sale.name : 'Sale'}</h3>
          <button data-modal-close type="button" className="icon-btn combo-modal-close" onClick={onClose} aria-label="Close">
            <X size={16} />
          </button>
        </div>

        <div className="combo-modal-body">
          {loading ? (
            <div className="muted combo-modal-state"><Loader2 size={16} className="spin" /> Loading sale…</div>
          ) : error ? (
            <div className="combo-modal-state">
              <div className="auth-error">{error}</div>
              {saleId && <button type="button" className="btn ghost small" onClick={() => void load(saleId)}>Retry</button>}
            </div>
          ) : sale ? (
            <>
              {sale.bannerUrl && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={sale.bannerUrl} alt={sale.name} className="sale-details-banner" />
              )}
              <div className="combo-details-summary">
                <div className="combo-details-badges"><SaleStatusBadge status={sale.status} /></div>
                <div className="muted combo-details-slug">/sales/{sale.slug || '—'}</div>
                {sale.description && <p className="combo-details-desc">{sale.description}</p>}
              </div>

              <dl className="combo-details-grid">
                <div><dt>Discount</dt><dd className="combo-strong">{percentOffLabel(sale.percentOff) || '—'}</dd></div>
                <div><dt>Products</dt><dd>{products.length}</dd></div>
                <div><dt>Discounted variants</dt><dd>{sale.discountedVariants ?? '—'}</dd></div>
                <div><dt>Starts</dt><dd>{formatSaleDateTime(sale.startsAt)}</dd></div>
                <div><dt>Ends</dt><dd>{formatSaleDateTime(sale.endsAt)}</dd></div>
                <div><dt>Started</dt><dd>{sale.startedAt ? formatSaleDateTime(sale.startedAt) : '—'}</dd></div>
                <div><dt>Finished</dt><dd>{sale.endedAt ? formatSaleDateTime(sale.endedAt) : '—'}</dd></div>
              </dl>

              <h4 className="combo-details-subhead">Products ({products.length})</h4>
              {products.length === 0 ? (
                <p className="muted">No products in this sale.</p>
              ) : (
                <ul className="sale-details-products">
                  {products.map((p) => (
                    <li key={p.productId}>
                      <span>{p.name || p.slug || p.productId}</span>
                      {p.slug && <Link href={`/products/${encodeURIComponent(p.slug)}`} target="_blank" className="muted">/{p.slug}</Link>}
                    </li>
                  ))}
                </ul>
              )}
            </>
          ) : null}
        </div>

        <div className="combo-modal-foot">
          <button type="button" className="btn ghost" onClick={onClose}>Close</button>
          {sale && (status === 'SCHEDULED' || status === 'RUNNING') && sale.slug && (
            <a className="btn ghost" href={saleHref(sale.slug)} target="_blank" rel="noopener noreferrer">
              <ExternalLink size={14} /> Storefront
            </a>
          )}
          {sale && actions.stop && (
            <button type="button" className="btn ghost sale-stop-button" onClick={() => onStop(sale)}>
              <OctagonX size={14} /> {status === 'RUNNING' ? 'End now' : 'Cancel sale'}
            </button>
          )}
          {sale && actions.edit && (
            <button type="button" className="btn primary" onClick={() => onEdit(sale)}>
              <Edit3 size={14} /> Edit
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
