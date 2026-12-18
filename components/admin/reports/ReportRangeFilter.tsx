'use client';

import React, { memo, useEffect, useRef, useState } from 'react';
import type { ReportQuery, ReportRange } from '../../../types/admin-report.types';
import { REPORT_RANGE_OPTIONS, sameQuery, validateCustomRange } from '../../../lib/admin-reports';

interface ReportRangeFilterProps {
  /** The period the report on screen was requested for. */
  value: ReportQuery;
  /** Days of the report on screen, used to prefill a custom range. */
  shownFrom?: string | null;
  shownTo?: string | null;
  disabled?: boolean;
  onApply: (query: ReportQuery) => void;
}

/**
 * Presets apply as soon as they are picked. "Custom Date Range" shows From/To
 * fields and applies only when "Apply Filter" is clicked with a valid range.
 */
function ReportRangeFilter({ value, shownFrom, shownTo, disabled, onApply }: ReportRangeFilterProps) {
  const [range, setRange] = useState<ReportRange>(value.range);
  const [from, setFrom] = useState(value.from ?? '');
  const [to, setTo] = useState(value.to ?? '');
  const [error, setError] = useState('');
  // The period this filter last asked for. When the URL catches up with it, the
  // admin may already be editing again (e.g. picked Custom), so keep their draft.
  const requested = useRef<ReportQuery | null>(null);

  const apply = (next: ReportQuery) => {
    requested.current = next;
    onApply(next);
  };

  // Follow outside changes to the applied period (e.g. browser Back/Forward).
  useEffect(() => {
    const own = requested.current;
    requested.current = null;
    if (own && sameQuery(own, value)) return;
    setRange(value.range);
    if (value.range === 'CUSTOM') {
      setFrom(value.from ?? '');
      setTo(value.to ?? '');
    }
    setError('');
  }, [value.range, value.from, value.to]);

  const pickRange = (next: ReportRange) => {
    setError('');
    setRange(next);
    if (next === 'CUSTOM') {
      // Start from the days currently shown so the admin only adjusts them.
      if (!from && shownFrom) setFrom(shownFrom);
      if (!to && shownTo) setTo(shownTo);
      return;
    }
    if (next !== value.range) apply({ range: next });
  };

  const applyCustom = (event: React.FormEvent) => {
    event.preventDefault();
    const problem = validateCustomRange(from, to);
    if (problem) {
      setError(problem);
      return;
    }
    setError('');
    apply({ range: 'CUSTOM', from, to });
  };

  return (
    <form className="report-filter" onSubmit={applyCustom} noValidate>
      <label className="report-field">
        <span>Range</span>
        <select
          value={range}
          onChange={(e) => pickRange(e.target.value as ReportRange)}
          disabled={disabled}
        >
          {REPORT_RANGE_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>{option.label}</option>
          ))}
        </select>
      </label>

      {range === 'CUSTOM' && (
        <>
          <label className="report-field">
            <span>From Date</span>
            <input
              type="date"
              value={from}
              max={to || undefined}
              onChange={(e) => { setFrom(e.target.value); setError(''); }}
              disabled={disabled}
              aria-invalid={Boolean(error) && (!from || from > to)}
              required
            />
          </label>
          <label className="report-field">
            <span>To Date</span>
            <input
              type="date"
              value={to}
              min={from || undefined}
              onChange={(e) => { setTo(e.target.value); setError(''); }}
              disabled={disabled}
              aria-invalid={Boolean(error) && (!to || from > to)}
              required
            />
          </label>
          <button type="submit" className="report-apply-btn" disabled={disabled}>Apply Filter</button>
        </>
      )}
      {error && <p className="report-filter-error" role="alert">{error}</p>}
    </form>
  );
}

export default memo(ReportRangeFilter);
