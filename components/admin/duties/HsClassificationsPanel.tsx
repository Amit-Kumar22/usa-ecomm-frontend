'use client';

import React from 'react';
import { AlertTriangle, Pencil, Plus, Shirt, Soup, Package } from 'lucide-react';
import { formatHsCode, formatTaxRate } from '../../../lib/duties';
import type { HsClassificationKey, ResolvedClassification } from '../../../lib/hs-classifications';

interface HsClassificationsPanelProps {
  classifications: ResolvedClassification[];
  loading: boolean;
  onConfigure: (classification: ResolvedClassification) => void;
  /** Classification whose editor is open; highlighted. */
  activeKey?: HsClassificationKey | null;
}

const ICONS: Record<HsClassificationKey, React.ElementType> = {
  APPAREL: Shirt,
  READY_TO_EAT: Soup,
  PACKAGED_FOOD: Package,
};

export default function HsClassificationsPanel({ classifications, loading, onConfigure, activeKey }: HsClassificationsPanelProps) {
  return (
    <div className="panel hs-class-panel">
      <div className="duties-section-head">
        <div>
          <h3>Product Classifications</h3>
          <p className="page-sub duties-panel-sub">
            One HS code and duty rate per classification; products inherit it.
          </p>
        </div>
      </div>

      <div className="hs-class-grid">
        {classifications.map((item) => {
          const Icon = ICONS[item.key];
          const active = activeKey === item.key;
          return (
            <div
              key={item.key}
              className={`hs-class-card${item.rate ? '' : ' is-empty'}${active ? ' is-active' : ''}`}
              title={item.hint}
            >
              <div className="hs-class-card-head">
                <span className="hs-class-icon"><Icon size={15} /></span>
                <div className="hs-class-name">
                  <b>{item.label}</b>
                  <small>{item.productType}</small>
                </div>
                <button
                  type="button"
                  className="hs-class-edit"
                  onClick={() => onConfigure(item)}
                  disabled={loading}
                  aria-label={`${item.rate ? 'Edit' : 'Configure'} ${item.label}`}
                >
                  {item.rate ? <><Pencil size={12} /> Edit</> : <><Plus size={12} /> Set up</>}
                </button>
              </div>

              <div className="hs-class-values">
                {loading ? (
                  <span className="skeleton" style={{ width: 120, height: 12 }} />
                ) : item.rate ? (
                  <>
                    <span><small>HS</small><b className="mono">{formatHsCode(item.rate.hsCode)}</b></span>
                    <span className="hs-class-sep" aria-hidden="true" />
                    <span><small>Duty</small><b>{formatTaxRate(item.rate.ratePercent)}%</b></span>
                  </>
                ) : (
                  <span className="hs-class-missing">Not configured</span>
                )}
              </div>

              {item.conflicts.length > 0 && (
                <p className="hs-class-conflict">
                  <AlertTriangle size={12} /> {item.conflicts.length} rates share this label (
                  {item.conflicts.map((rate) => formatHsCode(rate.hsCode)).join(', ')}). Keep one.
                </p>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
