'use client';

import React, { useEffect, useRef } from 'react';
import { AlertTriangle, Check, Info, MapPin, X } from 'lucide-react';
import { ADDRESS_LINE_FIELDS, differingAddressFields, type AddressLineField } from '../../lib/address';
import type { AddressLines, AddressVerification } from '../../types/address.types';

const FIELD_LABELS: Record<AddressLineField, string> = {
  line1: 'Address line 1',
  line2: 'Address line 2',
  city: 'City',
  state: 'State',
  zip: 'ZIP code',
};

interface AddressSuggestionDialogProps {
  /** Exactly what the customer typed, which "Save anyway" keeps. */
  entered: AddressLines;
  /** USPS's standard form, from the verify response. */
  suggested: AddressLines;
  result: AddressVerification;
  saving: boolean;
  onUseSuggested: () => void;
  onSaveEntered: () => void;
  onClose: () => void;
}

function AddressLinesList({ lines, differing }: { lines: AddressLines; differing?: Set<AddressLineField> }) {
  return (
    <dl className="address-choice-lines">
      {ADDRESS_LINE_FIELDS.map((field) => {
        const value = (lines[field] || '').trim();
        if (field === 'line2' && !value && !differing?.has(field)) return null;
        const differs = differing?.has(field) ?? false;
        return (
          <div key={field} className={differs ? 'is-different' : undefined}>
            <dt>{FIELD_LABELS[field]}</dt>
            <dd>
              {value || <span className="muted">(none)</span>}
              {differs && <span className="sr-only"> (differs from the USPS suggestion)</span>}
            </dd>
          </div>
        );
      })}
    </dl>
  );
}

export default function AddressSuggestionDialog({
  entered,
  suggested,
  result,
  saving,
  onUseSuggested,
  onSaveEntered,
  onClose,
}: AddressSuggestionDialogProps) {
  const differing = differingAddressFields(entered, suggested);
  const firstButtonRef = useRef<HTMLButtonElement | null>(null);
  const notes = (result.notes ?? []).filter((note) => typeof note === 'string' && note.trim());
  const message = typeof result.message === 'string' ? result.message.trim() : '';

  useEffect(() => {
    firstButtonRef.current?.focus();
  }, []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !saving) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, saving]);

  return (
    <div
      className="modal-backdrop address-modal-backdrop address-choice-backdrop"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !saving) onClose();
      }}
    >
      <div className="modal address-choice-modal" role="dialog" aria-modal="true" aria-labelledby="address-choice-title">
        <div className="address-modal-head">
          <div>
            <p className="eyebrow">USPS address check</p>
            <h3 id="address-choice-title">Choose the address to use</h3>
          </div>
          <button type="button" className="address-modal-close" onClick={onClose} disabled={saving} aria-label="Close address suggestion">
            <X size={18} />
          </button>
        </div>

        {(message || notes.length > 0) && (
          <div className="address-choice-message">
            <Info size={15} aria-hidden="true" />
            <span>
              {message}
              {notes.length > 0 && <small>{notes.join(' · ')}</small>}
            </span>
          </div>
        )}

        <div className="address-choice-grid">
          <section className="address-choice-card is-suggested" aria-labelledby="address-choice-suggested">
            <h4 id="address-choice-suggested"><MapPin size={15} aria-hidden="true" /> Did you mean this address?</h4>
            <p className="address-choice-sub">USPS standardized version</p>
            <AddressLinesList lines={suggested} />
            <button ref={firstButtonRef} type="button" className="btn primary" onClick={onUseSuggested} disabled={saving}>
              <Check size={15} /> Use Suggested Address
            </button>
          </section>

          <section className="address-choice-card is-entered" aria-labelledby="address-choice-entered">
            <h4 id="address-choice-entered">Keep your entered address?</h4>
            <p className="address-choice-sub">The address you entered</p>
            <AddressLinesList lines={entered} differing={differing} />
            {differing.size > 0 ? (
              <p className="address-choice-warning">
                <AlertTriangle size={14} aria-hidden="true" />
                <span>The fields in red differ from the USPS-standardized suggestion.</span>
              </p>
            ) : (
              <p className="address-choice-sub">This matches the USPS suggestion.</p>
            )}
            {result.wouldBeRejected && (
              <p className="address-choice-warning">
                <AlertTriangle size={14} aria-hidden="true" />
                <span>USPS could not confirm delivery to this address, so the store may refuse to save it as entered.</span>
              </p>
            )}
            <button type="button" className="btn ghost" onClick={onSaveEntered} disabled={saving}>
              {saving ? 'Saving...' : 'Use My Address / Save Anyway'}
            </button>
          </section>
        </div>
      </div>
    </div>
  );
}
