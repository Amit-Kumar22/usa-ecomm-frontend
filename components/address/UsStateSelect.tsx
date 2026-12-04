'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { usStateService } from '../../services/public/us-state.service';
import type { UsState } from '../../types/us-state.types';

interface UsStateSelectProps {
  value: string;
  onChange: (code: string) => void;
  required?: boolean;
  disabled?: boolean;
  className?: string;
  id?: string;
  name?: string;
  placeholder?: string;
}

export default function UsStateSelect({
  value,
  onChange,
  required = false,
  disabled = false,
  className,
  id,
  name,
  placeholder = 'Select a state',
}: UsStateSelectProps) {
  const [states, setStates] = useState<UsState[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [clearedInvalid, setClearedInvalid] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const list = await usStateService.shippable();
      setStates(list);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to load states');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const normalized = value ? value.trim().toUpperCase() : '';
  const matched = states.some((state) => state.code === normalized);

  useEffect(() => {
    if (loading || error || !normalized || states.length === 0) return;
    if (matched) {
      if (value !== normalized) onChange(normalized);
      return;
    }
    setClearedInvalid(true);
    onChange('');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading, error, normalized, matched, states.length]);

  const handleChange = (nextCode: string) => {
    setClearedInvalid(false);
    onChange(nextCode);
  };

  return (
    <>
      <select
        id={id}
        name={name}
        className={className}
        value={matched ? normalized : ''}
        onChange={(e) => handleChange(e.target.value)}
        required={required}
        disabled={disabled || loading || !!error}
        aria-busy={loading}
      >
        <option value="" disabled>
          {loading ? 'Loading states…' : error ? 'States unavailable' : placeholder}
        </option>
        {states.map((state) => (
          <option key={state.code} value={state.code}>
            {state.name} ({state.code})
          </option>
        ))}
      </select>
      {clearedInvalid && !error && (
        <span className="us-state-hint">Selected state is not eligible for delivery. Please pick a shippable state.</span>
      )}
      {error && (
        <span className="us-state-error">
          <span>{error}</span>
          <button type="button" onClick={() => void load()}>Retry</button>
        </span>
      )}
    </>
  );
}
