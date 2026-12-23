'use client';

import React from 'react';
import { AlertCircle, Pencil, Receipt, RefreshCw } from 'lucide-react';
import { formatMoney } from '../../../lib/catalog';
import type { CustomsFeeConfig } from '../../../types/duties.types';

interface CustomsFeeSectionProps {
  config: CustomsFeeConfig | null;
  loading: boolean;
  error: string;
  onEdit: () => void;
  onRetry: () => void;
}

export default function CustomsFeeSection({
  config,
  loading,
  error,
  onEdit,
  onRetry,
}: CustomsFeeSectionProps) {
  const configured = Boolean(config?.configured);
  const amountLabel = config?.fee ? formatMoney(config.fee) : '—';

  return (
    <div className="panel duties-customs-panel">
      <div className="panel-head">
        <div>
          <h3>Customs Fee</h3>
          <p className="page-sub duties-panel-sub">
            Flat processing and brokerage fee charged per order, separate from HS-code duty
            rates and state sales tax.
          </p>
        </div>
        <button
          type="button"
          className="btn dark small"
          onClick={onEdit}
          disabled={loading || !!error}
        >
          <Pencil size={14} />
          {configured ? 'Edit Configuration' : 'Configure'}
        </button>
      </div>

      {loading ? (
        <div className="muted duties-loading">Loading customs fee configuration...</div>
      ) : error ? (
        <div className="duties-error-row">
          <div className="auth-error" style={{ flex: 1 }}>
            <AlertCircle size={15} style={{ verticalAlign: '-2px', marginRight: 6 }} />
            {error}
          </div>
          <button type="button" className="btn ghost small" onClick={onRetry}>
            <RefreshCw size={14} /> Retry
          </button>
        </div>
      ) : !config || !configured ? (
        <div className="duties-empty">
          <span className="duties-empty-icon">
            <Receipt size={22} />
          </span>
          <div>
            <b>Customs fee not configured</b>
            <p>
              Checkout is blocked until a customs fee is set. Set 0 to explicitly configure no
              customs fee.
            </p>
          </div>
          <button type="button" className="btn primary small" onClick={onEdit}>
            Set Customs Fee
          </button>
        </div>
      ) : (
        <div className="customs-overview">
          <div className="customs-hero">
            <span className="customs-hero-label">Customs Fee per Order</span>
            <strong>{amountLabel}</strong>
            <div className="customs-hero-tags">
              <span className="badge green">Configured</span>
            </div>
          </div>
          <div className="customs-facts">
            <div className="customs-fact">
              <span>Currency</span>
              <b>{config.fee?.currency || '—'}</b>
            </div>
            <div className="customs-fact">
              <span>Configuration Status</span>
              <span className="badge green">Configured</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
