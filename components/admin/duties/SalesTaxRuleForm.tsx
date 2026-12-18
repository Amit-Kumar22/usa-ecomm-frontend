'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Loader2, Pencil, X } from 'lucide-react';
import { adminDutiesService } from '../../../services/admin/admin-duties.service';
import {
  buildSalesTaxRuleRequest,
  formatTaxRate,
  isValidStateCode,
  stateName,
  US_STATES,
  validateTaxRate,
} from '../../../lib/duties';
import type { SalesTaxRule } from '../../../types/duties.types';
import ToggleSwitch from './ToggleSwitch';

interface SalesTaxRuleFormProps {
  open: boolean;
  mode: 'create' | 'edit' | 'view';
  rule: SalesTaxRule | null;
  token: string | null;
  onClose: () => void;
  onSaved: (rule: SalesTaxRule, message: string) => void;
}

export default function SalesTaxRuleForm({
  open,
  mode: initialMode,
  rule,
  token,
  onClose,
  onSaved,
}: SalesTaxRuleFormProps) {
  const [mode, setMode] = useState<'create' | 'edit' | 'view'>(initialMode);
  const [stateCode, setStateCode] = useState('');
  const [rateText, setRateText] = useState('');
  const [dutiesTaxable, setDutiesTaxable] = useState(false);
  const [shippingTaxable, setShippingTaxable] = useState(false);
  const [enabled, setEnabled] = useState(true);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);

  useEffect(() => {
    if (!open) return;
    setMode(initialMode);
    setError('');
    setSaving(false);
    savingRef.current = false;

    if (initialMode === 'create' || !rule) {
      setStateCode('');
      setRateText('');
      setDutiesTaxable(false);
      setShippingTaxable(false);
      setEnabled(true);
    } else {
      setStateCode(rule.stateCode);
      setRateText(formatTaxRate(rule.ratePercent));
      setDutiesTaxable(rule.dutiesTaxable);
      setShippingTaxable(rule.shippingTaxable);
      setEnabled(rule.enabled);
    }
  }, [open, initialMode, rule]);

  if (!open) return null;

  const isReadOnly = mode === 'view';
  const isExisting = mode !== 'create' || Boolean(rule);
  const title = isExisting
    ? `${isReadOnly ? 'Sales Tax Rule' : 'Edit Sales Tax Rule'}${rule ? ` — ${rule.stateCode}` : ''}`
    : 'Add Sales Tax Rule';

  const handleClose = () => {
    if (savingRef.current) return;
    onClose();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isReadOnly || savingRef.current) return;

    const nextCode = stateCode.trim().toUpperCase();
    if (!nextCode) {
      setError('State code is required.');
      return;
    }
    if (!isValidStateCode(nextCode)) {
      setError('Enter a valid two-letter US state code (for example NJ or CA).');
      return;
    }

    const rate = validateTaxRate(rateText);
    if (rate.value === undefined) {
      setError(rate.error ?? 'Enter a valid tax rate.');
      return;
    }

    savingRef.current = true;
    setSaving(true);
    setError('');
    try {
      const payload = buildSalesTaxRuleRequest(
        rate.value,
        dutiesTaxable,
        shippingTaxable,
        enabled,
      );
      const saved = await adminDutiesService.upsertSalesTaxRule(nextCode, payload, token);
      onSaved(
        saved,
        `Sales tax rule for ${saved.stateCode} ${isExisting ? 'updated' : 'created'} successfully.`,
      );
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to save the sales tax rule.');
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={handleClose}>
      <div className="modal duties-modal" onClick={(e) => e.stopPropagation()}>
        <div className="duties-modal-head">
          <div>
            <h3>{title}</h3>
            <p className="muted">
              {isExisting
                ? stateName(stateCode) || 'State sales tax configuration'
                : 'Configure sales tax for a US state. Saving replaces the existing rule for that state.'}
            </p>
          </div>
          <div className="duties-modal-head-actions">
            {isReadOnly && (
              <button type="button" className="btn ghost small" onClick={() => setMode('edit')}>
                <Pencil size={14} /> Edit Rule
              </button>
            )}
            <button data-modal-close
              type="button"
              className="icon-btn duties-modal-close"
              onClick={handleClose}
              disabled={saving}
              aria-label="Close sales tax rule dialog"
            >
              <X size={16} />
            </button>
          </div>
        </div>

        {error && <div className="auth-error" style={{ marginBottom: 14 }}>{error}</div>}

        <form id="sales-tax-rule-form" onSubmit={handleSubmit}>
          <div className="modal-grid">
            <label className="field">
              State Code *
              <input
                value={stateCode}
                onChange={(e) => setStateCode(e.target.value.toUpperCase())}
                placeholder="e.g. NJ"
                maxLength={2}
                list="us-state-options"
                disabled={isReadOnly || isExisting}
                autoComplete="off"
                autoFocus={!isExisting}
              />
              <datalist id="us-state-options">
                {US_STATES.map((state) => (
                  <option key={state.code} value={state.code}>
                    {state.name}
                  </option>
                ))}
              </datalist>
              {isExisting && (
                <span className="field-hint">
                  State code is the rule identifier and cannot be changed.
                </span>
              )}
            </label>

            <label className="field">
              Tax Rate (%) *
              <input
                type="number"
                min="0"
                max="30"
                step="0.001"
                value={rateText}
                onChange={(e) => setRateText(e.target.value)}
                placeholder="e.g. 6.625"
                disabled={isReadOnly}
              />
              <span className="field-hint">Decimal values such as 6.625 are supported.</span>
            </label>
          </div>

          <div className="duties-switch-list">
            <div className="switch-field">
              <div className="switch-copy">
                <b>Duties Taxable</b>
                <small>Also tax import duties and customs fees for this state.</small>
              </div>
              <ToggleSwitch
                checked={dutiesTaxable}
                onChange={setDutiesTaxable}
                disabled={isReadOnly}
                ariaLabel="Duties taxable"
              />
            </div>

            <div className="switch-field">
              <div className="switch-copy">
                <b>Shipping Taxable</b>
                <small>Also tax shipping and packaging for this state.</small>
              </div>
              <ToggleSwitch
                checked={shippingTaxable}
                onChange={setShippingTaxable}
                disabled={isReadOnly}
                ariaLabel="Shipping taxable"
              />
            </div>

            <div className="switch-field">
              <div className="switch-copy">
                <b>Enabled</b>
                <small>Disabled rules stop sales tax collection for this state.</small>
              </div>
              <ToggleSwitch
                checked={enabled}
                onChange={setEnabled}
                disabled={isReadOnly}
                ariaLabel="Rule enabled"
              />
            </div>
          </div>
        </form>

        <div className="duties-modal-foot">
          <button type="button" className="btn ghost" onClick={handleClose} disabled={saving}>
            {isReadOnly ? 'Close' : 'Cancel'}
          </button>
          {!isReadOnly && (
            <button
              type="submit"
              form="sales-tax-rule-form"
              className="btn primary"
              disabled={saving}
            >
              {saving && <Loader2 size={15} className="spin" />}
              {saving ? 'Saving...' : 'Save Changes'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
