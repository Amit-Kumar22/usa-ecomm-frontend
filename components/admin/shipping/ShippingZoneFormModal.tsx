'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Loader2, MapPinned, X } from 'lucide-react';
import ToggleSwitch from '../duties/ToggleSwitch';
import StateSelector from './StateSelector';
import { adminShippingService } from '../../../services/admin/admin-shipping.service';
import {
  errorMessage,
  normalizeZoneCode,
  sortStateCodes,
  toZoneRequest,
  validateZoneForm,
} from '../../../lib/shipping';
import type {
  ShippingZone,
  ShippingZoneFormValues,
} from '../../../types/shipping.types';

interface ShippingZoneFormModalProps {
  open: boolean;
  mode: 'create' | 'edit';
  zone: ShippingZone | null;
  token: string | null;
  onClose: () => void;
  onSaved: (zone: ShippingZone, message: string) => void;
  /** Every existing zone (from the page's zone list), used to disable states other zones already own. */
  zones?: ShippingZone[];
}

const EMPTY_FORM: ShippingZoneFormValues = {
  active: true,
  code: '',
  name: '',
  states: [],
};

export default function ShippingZoneFormModal({
  open,
  mode,
  zone,
  token,
  onClose,
  onSaved,
  zones,
}: ShippingZoneFormModalProps) {
  const [values, setValues] = useState<ShippingZoneFormValues>(EMPTY_FORM);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);

  const assignedElsewhere = useMemo(() => {
    const map = new Map<string, string>();
    for (const other of zones ?? []) {
      if (mode === 'edit' && zone && other.publicId === zone.publicId) continue;
      for (const code of other.states ?? []) {
        map.set(String(code).trim().toUpperCase(), other.name || other.code || 'another zone');
      }
    }
    return map;
  }, [zones, mode, zone]);

  useEffect(() => {
    if (!open) return;
    if (mode === 'edit' && zone) {
      setValues({
        active: zone.active,
        code: zone.code,
        name: zone.name,
        states: sortStateCodes(zone.states ?? []),
      });
    } else {
      setValues({ ...EMPTY_FORM });
    }
    setErrors({});
    setFormError('');
    setSaving(false);
    savingRef.current = false;
  }, [open, mode, zone]);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !savingRef.current) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const isEdit = mode === 'edit' && Boolean(zone);
  const title = isEdit ? `Edit ${zone?.name || 'Shipping Zone'}` : 'Create Shipping Zone';

  const setField = <K extends keyof ShippingZoneFormValues>(key: K, value: ShippingZoneFormValues[K]) => {
    setValues((current) => ({ ...current, [key]: value }));
    setErrors((current) => {
      if (!current[key as string]) return current;
      const next = { ...current };
      delete next[key as string];
      return next;
    });
    setFormError('');
  };

  const handleClose = () => {
    if (savingRef.current) return;
    onClose();
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (savingRef.current) return;

    const next = {
      ...values,
      code: normalizeZoneCode(values.code),
      name: values.name.trim(),
      states: sortStateCodes(values.states),
    };
    const validation = validateZoneForm(next);
    const taken = next.states.filter((code) => assignedElsewhere.has(code));
    if (!validation.states && taken.length > 0) {
      validation.states = `Already assigned to another zone: ${taken
        .map((code) => `${code} (${assignedElsewhere.get(code)})`)
        .join(', ')}. Remove ${taken.length === 1 ? 'it' : 'them'} to continue.`;
    }
    if (Object.keys(validation).length > 0) {
      setErrors(validation);
      setFormError('Please fix the highlighted fields before saving.');
      return;
    }
    if (!token) {
      setFormError('Please sign in again to save this shipping zone.');
      return;
    }

    savingRef.current = true;
    setSaving(true);
    setFormError('');
    setErrors({});
    try {
      const payload = toZoneRequest(next);
      const saved = isEdit && zone
        ? await adminShippingService.updateShippingZone(zone.publicId, payload, token)
        : await adminShippingService.createShippingZone(payload, token);
      onSaved(
        saved,
        isEdit
          ? `${saved.name || 'Shipping zone'} updated successfully. Existing rates were left unchanged.`
          : `${saved.name || 'Shipping zone'} created. Configure its shipping rates next.`,
      );
      onClose();
    } catch (cause: unknown) {
      setFormError(errorMessage(cause, 'Failed to save the shipping zone.'));
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  return (
    <div className="modal-backdrop shipping-modal-backdrop" onClick={handleClose}>
      <div
        className="modal shipping-modal zone-form-modal"
        onClick={(event) => event.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="shipping-zone-form-title"
      >
        <div className="shipping-modal-head">
          <div>
            <span className="shipping-modal-eyebrow">{isEdit ? 'Zone configuration' : 'New coverage area'}</span>
            <h3 id="shipping-zone-form-title">{title}</h3>
            <p className="muted">
              {isEdit
                ? 'Updating basic zone information does not change its configured rates.'
                : 'Create the destination zone first, then configure its STANDARD and EXPRESS rates.'}
            </p>
          </div>
          <button
            type="button"
            className="icon-btn"
            onClick={handleClose}
            disabled={saving}
            aria-label="Close shipping zone form"
          >
            <X size={16} />
          </button>
        </div>

        {formError && <div className="auth-error" style={{ marginBottom: 14 }}>{formError}</div>}

        <form onSubmit={submit}>
          <div className="shipping-form-grid">
            <label className={`field ${errors.name ? 'has-error' : ''}`}>
              <span>Zone Name *</span>
              <input
                value={values.name}
                onChange={(event) => setField('name', event.target.value)}
                placeholder="East Coast"
                maxLength={120}
                disabled={saving}
                autoFocus
              />
              {errors.name && <small className="field-hint shipping-field-error">{errors.name}</small>}
            </label>

            <label className={`field ${errors.code ? 'has-error' : ''}`}>
              <span>Zone Code *</span>
              <input
                value={values.code}
                onChange={(event) => setField('code', event.target.value.toUpperCase())}
                placeholder="US-EAST"
                maxLength={32}
                disabled={saving || isEdit}
                autoComplete="off"
                style={{ textTransform: 'uppercase' }}
              />
              <small className="field-hint">
                {isEdit
                  ? 'Zone code cannot be changed after creation.'
                  : '2–32 characters: A–Z, 0–9 and hyphens.'}
              </small>
              {errors.code && <small className="field-hint shipping-field-error">{errors.code}</small>}
            </label>
          </div>

          <div className={`shipping-states-field ${errors.states ? 'has-error' : ''}`}>
            <div className="shipping-field-heading">
              <div>
                <span>Assigned US States</span>
                <small>
                  Each state can belong to only one zone. States already assigned to another zone are disabled.
                </small>
              </div>
              <span className="shipping-selection-count">
                {values.states.length} selected
              </span>
            </div>
            <StateSelector
              value={values.states}
              onChange={(states) => setField('states', states)}
              disabled={saving}
              error={errors.states}
              unavailable={assignedElsewhere}
            />
          </div>

          <div className="shipping-active-row">
            <div className="shipping-active-copy">
              <span className="shipping-active-icon"><MapPinned size={17} /></span>
              <div>
                <b>Zone active</b>
                <small>Inactive zones are not used when calculating available shipping options.</small>
              </div>
            </div>
            <ToggleSwitch
              checked={values.active}
              onChange={(active) => setField('active', active)}
              disabled={saving}
              ariaLabel="Shipping zone active"
            />
          </div>

          <div className="modal-actions">
            <button type="button" className="btn ghost" onClick={handleClose} disabled={saving}>
              Cancel
            </button>
            <button type="submit" className="btn primary" disabled={saving}>
              {saving
                ? <><Loader2 size={15} className="spin" /> Saving…</>
                : isEdit ? 'Save Changes' : 'Create Zone'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
