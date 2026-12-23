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
  /** State code -> name of the other zone it already belongs to. Those states cannot be picked. */
  unavailable?: Map<string, string>;
}

export default function StateSelector({
  value,
  onChange,
  disabled = false,
  error,
  unavailable,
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
    } else if (unavailable?.has(normalized)) {
      return;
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
    commit([
      ...selected,
      ...US_STATES.map((state) => state.code).filter((code) => !selectedSet.has(code) && !unavailable?.has(code)),
    ]);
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
              const takenBy = unavailable?.get(state.code);
              // A taken state that is somehow selected stays clickable so it can be removed.
              const locked = Boolean(takenBy) && !checked;
              return (
                <button
                  key={state.code}
                  type="button"
                  className={`shipping-state-option ${checked ? 'is-selected' : ''} ${locked ? 'is-assigned' : ''}`}
                  onClick={() => toggleState(state.code)}
                  disabled={disabled || locked}
                  aria-pressed={checked}
                  aria-disabled={locked || undefined}
                  title={takenBy ? `Already assigned to ${takenBy}` : undefined}
                >
                  <span className={`shipping-state-check ${checked ? 'is-checked' : ''}`}>
                    {checked && <Check size={11} />}
                  </span>
                  <span className="shipping-state-option-code">{state.code}</span>
                  <span className="shipping-state-option-name">{state.name}</span>
                  {locked && <span className="shipping-state-assigned-tag">Already assigned</span>}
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
