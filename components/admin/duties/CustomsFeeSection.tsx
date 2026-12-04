'use client';

import React from 'react';
import { AlertCircle, Pencil, Receipt, RefreshCw } from 'lucide-react';
import { formatMoney } from '../../../lib/catalog';
import { formatTaxRate } from '../../../lib/duties';
import type { CustomsFeeConfig } from '../../../types/duties.types';

interface CustomsFeeSectionProps {
  config: CustomsFeeConfig | null;
  loading: boolean;
  error: string;
  onEdit: () => void;
  onRetry: () => void;
}

function formatDateTimeSafe(iso?: string | null): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString();
}

function BooleanValue({ value, fallback }: { value?: boolean; fallback: string }) {
  if (value === undefined) return <span className="muted">{fallback}</span>;
  return (
    <span className={`badge ${value ? 'green' : 'gray'}`}>{value ? 'Yes' : 'No'}</span>
  );
}

export default function CustomsFeeSection({
  config,
  loading,
  error,
  onEdit,
  onRetry,
}: CustomsFeeSectionProps) {
  const configured = Boolean(config?.configured);
  const amountLabel = config?.fee
    ? formatMoney(config.fee)
    : config?.ratePercent !== undefined
      ? `${formatTaxRate(config.ratePercent)}%`
      : '—';

  return (
    <div className="panel duties-customs-panel">
      <div className="panel-head">
        <div>
          <h3>Customs Duties</h3>
          <p className="page-sub duties-panel-sub">
            Fixed processing and brokerage fee applied per order. This is separate from state
            sales tax rules.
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
        <>
          <div className="customs-overview">
            <div className="customs-hero">
              <span className="customs-hero-label">Customs Fee / Tax Rate</span>
              <strong>{amountLabel}</strong>
              <div className="customs-hero-tags">
                <span className={`badge ${config.enabled === false ? 'red' : 'green'}`}>
                  {config.enabled === false ? 'Disabled' : 'Enabled'}
                </span>
                <span className={`badge ${configured ? 'green' : 'gray'}`}>
                  {configured ? 'Configured' : 'Not configured'}
                </span>
              </div>
            </div>

            <div className="customs-facts">
              <div className="customs-fact">
                <span>Duties Taxable</span>
                <BooleanValue
                  value={config.dutiesTaxable}
                  fallback="Configured per state"
                />
              </div>
              <div className="customs-fact">
                <span>Shipping Taxable</span>
                <BooleanValue
                  value={config.shippingTaxable}
                  fallback="Configured per state"
                />
              </div>
              <div className="customs-fact">
                <span>State Code</span>
                <b>{config.stateCode || 'All states (global)'}</b>
              </div>
              <div className="customs-fact">
                <span>Configuration Status</span>
                <span className={`badge ${configured ? 'green' : 'gray'}`}>
                  {configured ? 'Configured' : 'Not configured'}
                </span>
              </div>
              <div className="customs-fact">
                <span>Last Updated</span>
                <b>{formatDateTimeSafe(config.updatedAt)}</b>
              </div>
              <div className="customs-fact">
                <span>Applies To</span>
                <b>All orders</b>
              </div>
            </div>
          </div>
          <p className="duties-note">
            Duties taxable and shipping taxable are controlled per state in the Sales Tax Rules
            section below.
          </p>
        </>
      )}
    </div>
  );
}
