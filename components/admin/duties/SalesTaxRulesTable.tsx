'use client';

import React from 'react';
import { Edit3, Plus, Power } from 'lucide-react';
import AdminRowActions from '../AdminRowActions';
import { formatTaxRate, stateName } from '../../../lib/duties';
import type { SalesTaxRule } from '../../../types/duties.types';

interface SalesTaxRulesTableProps {
  rules: SalesTaxRule[];
  total: number;
  loading: boolean;
  onView: (rule: SalesTaxRule) => void;
  onEdit: (rule: SalesTaxRule) => void;
  /** Flip `enabled`, keeping the rule's other values. */
  onToggle?: (rule: SalesTaxRule) => void;
  /** State code whose toggle request is in flight. */
  togglingState?: string | null;
  onAdd: () => void;
}

function formatDateTimeSafe(iso?: string | null): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString();
}

function YesNo({ value }: { value: boolean }) {
  return <span className={`badge ${value ? 'green' : 'gray'}`}>{value ? 'Yes' : 'No'}</span>;
}

export default function SalesTaxRulesTable({
  rules,
  total,
  loading,
  onView,
  onEdit,
  onToggle,
  togglingState,
  onAdd,
}: SalesTaxRulesTableProps) {
  return (
    <>
      <div className="table-wrap">
        <table className="data-table duties-rules-table">
          <thead>
            <tr>
              <th>State Code</th>
              <th>Tax Rate (%)</th>
              <th>Duties Taxable</th>
              <th>Shipping Taxable</th>
              <th>Status</th>
              <th>Last Updated</th>
              <th className="text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={7} className="muted duties-table-message">
                  Loading sales tax rules...
                </td>
              </tr>
            ) : rules.length === 0 ? (
              <tr>
                <td colSpan={7}>
                  {total > 0 ? (
                    <div className="duties-table-message muted">
                      No sales tax rules match your filters.
                    </div>
                  ) : (
                    <div className="duties-inline-empty">
                      <div>
                        <b>No sales tax rules found</b>
                        <p>Add a state rule to start collecting sales tax for that state.</p>
                      </div>
                      <button type="button" className="btn primary small" onClick={onAdd}>
                        <Plus size={14} /> Add New Tax Rule
                      </button>
                    </div>
                  )}
                </td>
              </tr>
            ) : (
              rules.map((rule) => (
                <tr key={rule.stateCode}>
                  <td>
                    <div className="duties-state-cell">
                      <span className="duties-state-code">{rule.stateCode}</span>
                      <small>{stateName(rule.stateCode) || 'Unknown state'}</small>
                    </div>
                  </td>
                  <td>
                    <span className="duties-rate">{formatTaxRate(rule.ratePercent)}%</span>
                  </td>
                  <td>
                    <YesNo value={rule.dutiesTaxable} />
                  </td>
                  <td>
                    <YesNo value={rule.shippingTaxable} />
                  </td>
                  <td>
                    <span className={`badge ${rule.enabled ? 'green' : 'red'}`}>
                      {rule.enabled ? 'Enabled' : 'Disabled'}
                    </span>
                  </td>
                  <td className="duties-updated">{formatDateTimeSafe(rule.updatedAt)}</td>
                  <td>
                    <AdminRowActions
                      view={{ onClick: () => onView(rule), title: 'View rule details' }}
                      menuLabel={`More actions for ${stateName(rule.stateCode) || 'tax rule'}`}
                      items={[
                        { label: 'Edit tax rule', icon: <Edit3 size={14} />, onClick: () => onEdit(rule) },
                        {
                          label: togglingState === rule.stateCode ? 'Saving...' : rule.enabled ? 'Disable tax rule' : 'Enable tax rule',
                          icon: <Power size={14} />,
                          onClick: () => onToggle?.(rule),
                          danger: rule.enabled,
                          disabled: Boolean(togglingState),
                          hidden: !onToggle,
                        },
                      ]}
                    />
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {!loading && total > 0 && (
        <div className="duties-table-foot">
          Showing <b>{rules.length}</b> of <b>{total}</b> tax rule{total === 1 ? '' : 's'}
        </div>
      )}
    </>
  );
}
