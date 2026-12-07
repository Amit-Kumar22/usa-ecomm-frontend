'use client';

import React, { useMemo, useState } from 'react';
import { Check, ChevronDown, Search, X } from 'lucide-react';
import {
  normalizeStateCode,
  sortStateCodes,
  stateLabel,
  US_STATES,
} from '../../../lib/shipping';

interface StateSelectorProps {
  value: string[];
  onChange: (states: string[]) => void;
  disabled?: boolean;
  error?: string;
}

export default function StateSelector({
  value,
  onChange,
  disabled = false,
  error,
}: StateSelectorProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');

  const selected = useMemo(
    () => sortStateCodes((value ?? []).map(normalizeStateCode)),
    [value],
  );
  const selectedSet = useMemo(() => new Set(selected), [selected]);

  const filtered = useMemo(() => {
    const search = query.trim().toLowerCase();
    if (!search) return US_STATES;
    return US_STATES.filter((state) => (
      state.code.toLowerCase().includes(search)
      || state.name.toLowerCase().includes(search)
    ));
  }, [query]);

  const commit = (next: string[]) => {
    onChange(sortStateCodes(next));
  };

  const toggleState = (code: string) => {
    if (disabled) return;
    const normalized = normalizeStateCode(code);
    if (selectedSet.has(normalized)) {
      commit(selected.filter((state) => state !== normalized));
    } else {
      commit([...selected, normalized]);
    }
  };

  const removeState = (code: string) => {
    if (disabled) return;
    commit(selected.filter((state) => state !== code));
  };

  const selectAll = () => {
    if (disabled) return;
    commit(US_STATES.map((state) => state.code));
  };

  const clearAll = () => {
    if (disabled) return;
    commit([]);
  };

  return (
    <div className={`shipping-state-selector ${error ? 'has-error' : ''}`}>
      <div className="shipping-state-selected">
        {selected.length === 0 ? (
          <span className="shipping-state-placeholder">No states selected</span>
        ) : (
          selected.map((code) => (
            <span key={code} className="shipping-state-chip" title={stateLabel(code)}>
              {code}
              <button
                type="button"
                onClick={() => removeState(code)}
                disabled={disabled}
                aria-label={`Remove ${stateLabel(code)}`}
              >
                <X size={11} />
              </button>
            </span>
          ))
        )}
      </div>

      <button
        type="button"
        className={`shipping-state-trigger ${open ? 'is-open' : ''}`}
        onClick={() => setOpen((current) => !current)}
        disabled={disabled}
        aria-expanded={open}
        aria-controls="shipping-state-panel"
      >
        <span>{selected.length ? `${selected.length} state${selected.length === 1 ? '' : 's'} selected` : 'Select US states'}</span>
        <ChevronDown size={15} />
      </button>

      {open && (
        <div className="shipping-state-panel" id="shipping-state-panel">
          <div className="shipping-state-panel-head">
            <div className="shipping-state-search">
              <Search size={14} />
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search states"
                autoComplete="off"
                disabled={disabled}
              />
            </div>
            <div className="shipping-state-panel-actions">
              <button type="button" className="btn ghost small" onClick={selectAll} disabled={disabled}>
                Select All
              </button>
              <button type="button" className="btn ghost small" onClick={clearAll} disabled={disabled || selected.length === 0}>
                Clear
              </button>
            </div>
          </div>

          <div className="shipping-state-grid">
            {filtered.length === 0 ? (
              <p className="shipping-state-no-results">No matching states.</p>
            ) : filtered.map((state) => {
              const checked = selectedSet.has(state.code);
              return (
                <button
                  key={state.code}
                  type="button"
                  className={`shipping-state-option ${checked ? 'is-selected' : ''}`}
                  onClick={() => toggleState(state.code)}
                  disabled={disabled}
                  aria-pressed={checked}
                >
                  <span className={`shipping-state-check ${checked ? 'is-checked' : ''}`}>
                    {checked && <Check size={11} />}
                  </span>
                  <span className="shipping-state-option-code">{state.code}</span>
                  <span className="shipping-state-option-name">{state.name}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {error && <small className="field-hint shipping-field-error">{error}</small>}
    </div>
  );
}
