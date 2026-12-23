'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import type { AdminDashboardRange } from '../../../types/admin-dashboard.types';
import styles from './AdminDashboard.module.css';

export interface RangeOption {
  value: AdminDashboardRange;
  label: string;
}

interface DateRangePopupProps {
  open: boolean;
  options: RangeOption[];
  range: AdminDashboardRange;
  from: string;
  to: string;
  onApply: (range: AdminDashboardRange, from: string, to: string) => void;
  onClose: () => void;
}

const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];

/** Local YYYY-MM-DD (no UTC shift). */
function isoDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function parseIso(value: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const [y, m, d] = value.split('-').map(Number);
  const date = new Date(y, m - 1, d);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function formatRangeDay(value: string): string {
  const date = parseIso(value);
  return date ? date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : '—';
}

/**
 * Dashboard date range picker shown on the dashboard itself (no navigation, no
 * native pickers). Presets and a custom range are only applied on Apply.
 */
export default function DateRangePopup({ open, options, range, from, to, onApply, onClose }: DateRangePopupProps) {
  const today = useMemo(() => isoDate(new Date()), [open]); // eslint-disable-line react-hooks/exhaustive-deps
  const [draftRange, setDraftRange] = useState<AdminDashboardRange>(range);
  const [draftFrom, setDraftFrom] = useState(from);
  const [draftTo, setDraftTo] = useState(to);
  const [hover, setHover] = useState('');
  const [month, setMonth] = useState(() => new Date());
  const [error, setError] = useState('');
  const dialogRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    setDraftRange(range);
    setDraftFrom(from);
    setDraftTo(to);
    setHover('');
    setError('');
    const anchor = parseIso(to) || parseIso(from) || new Date();
    setMonth(new Date(anchor.getFullYear(), anchor.getMonth(), 1));
  }, [open, range, from, to]);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.setTimeout(() => dialogRef.current?.focus(), 0);
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = previous;
    };
  }, [open, onClose]);

  if (!open) return null;

  const year = month.getFullYear();
  const monthIndex = month.getMonth();
  const firstWeekday = new Date(year, monthIndex, 1).getDay();
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const cells: (string | null)[] = [
    ...Array.from({ length: firstWeekday }, () => null),
    ...Array.from({ length: daysInMonth }, (_, index) => isoDate(new Date(year, monthIndex, index + 1))),
  ];
  const nextMonthStart = isoDate(new Date(year, monthIndex + 1, 1));
  const canGoNext = nextMonthStart <= today;

  // While picking the end date, preview the range up to the hovered day.
  const rangeEnd = draftRange === 'CUSTOM' ? (draftTo || (draftFrom && hover >= draftFrom ? hover : '')) : '';
  const rangeStart = draftRange === 'CUSTOM' ? draftFrom : '';

  const pickDay = (day: string) => {
    setError('');
    setDraftRange('CUSTOM');
    if (draftRange !== 'CUSTOM' || !draftFrom || draftTo || day < draftFrom) {
      setDraftFrom(day);
      setDraftTo('');
    } else {
      setDraftTo(day);
    }
  };

  const apply = () => {
    if (draftRange !== 'CUSTOM') {
      onApply(draftRange, from, to);
      return;
    }
    if (!draftFrom || !draftTo) {
      setError('Select both a start date and an end date.');
      return;
    }
    if (draftFrom > draftTo) {
      setError('The start date must be on or before the end date.');
      return;
    }
    onApply('CUSTOM', draftFrom, draftTo);
  };

  return (
    <div className={`modal-backdrop ${styles.rangeBackdrop}`} onClick={onClose}>
      <div
        ref={dialogRef}
        tabIndex={-1}
        className={`modal ${styles.rangeModal}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="dashboard-range-title"
        onClick={(event) => event.stopPropagation()}
      >
        <div className={styles.rangeModalHead}>
          <div>
            <h3 id="dashboard-range-title">Date range</h3>
            <p className="muted">Pick a preset or choose a start and end date on the calendar.</p>
          </div>
          <button type="button" className={`icon-btn ${styles.rangeModalClose}`} onClick={onClose} aria-label="Close date range picker">
            <X size={16} />
          </button>
        </div>

        <div className={styles.rangePresets} role="radiogroup" aria-label="Date range presets">
          {options.map((option) => (
            <button
              key={option.value}
              type="button"
              role="radio"
              aria-checked={draftRange === option.value}
              className={`${styles.rangePreset} ${draftRange === option.value ? styles.rangePresetActive : ''}`}
              onClick={() => { setDraftRange(option.value); setError(''); }}
            >
              {option.label}
            </button>
          ))}
        </div>

        <div className={styles.rangeSummary}>
          <div className={styles.rangeSummaryField}>
            <span>Start date</span>
            <strong>{draftRange === 'CUSTOM' && draftFrom ? formatRangeDay(draftFrom) : '—'}</strong>
          </div>
          <div className={styles.rangeSummaryField}>
            <span>End date</span>
            <strong>{draftRange === 'CUSTOM' && draftTo ? formatRangeDay(draftTo) : '—'}</strong>
          </div>
        </div>

        <div className={styles.calendar} onMouseLeave={() => setHover('')}>
          <div className={styles.calendarHead}>
            <button
              type="button"
              className={`icon-btn ${styles.calendarNav}`}
              onClick={() => setMonth(new Date(year, monthIndex - 1, 1))}
              aria-label="Previous month"
            >
              <ChevronLeft size={16} />
            </button>
            <strong aria-live="polite">{month.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}</strong>
            <button
              type="button"
              className={`icon-btn ${styles.calendarNav}`}
              onClick={() => setMonth(new Date(year, monthIndex + 1, 1))}
              disabled={!canGoNext}
              aria-label="Next month"
            >
              <ChevronRight size={16} />
            </button>
          </div>
          <div className={styles.calendarGrid} role="grid" aria-label="Choose dates">
            {WEEKDAYS.map((day) => <span key={day} className={styles.calendarWeekday} role="columnheader">{day}</span>)}
            {cells.map((day, index) => {
              if (!day) return <span key={`blank-${index}`} aria-hidden="true" />;
              const future = day > today;
              const isStart = day === rangeStart;
              const isEnd = day === rangeEnd;
              const inRange = Boolean(rangeStart && rangeEnd && day > rangeStart && day < rangeEnd);
              const className = [
                styles.calendarDay,
                inRange ? styles.calendarInRange : '',
                isStart || isEnd ? styles.calendarEdge : '',
                day === today ? styles.calendarToday : '',
              ].filter(Boolean).join(' ');
              return (
                <button
                  key={day}
                  type="button"
                  role="gridcell"
                  className={className}
                  disabled={future}
                  aria-selected={isStart || isEnd || inRange}
                  aria-label={formatRangeDay(day)}
                  onClick={() => pickDay(day)}
                  onMouseEnter={() => setHover(day)}
                >
                  {Number(day.slice(8))}
                </button>
              );
            })}
          </div>
          <p className={styles.calendarHint}>
            {draftRange !== 'CUSTOM'
              ? 'Click a day to choose a custom range instead.'
              : !draftFrom || draftTo ? 'Click a day to set the start date.' : 'Now click the end date.'}
          </p>
        </div>

        {error && <span className={styles.validation} role="alert">{error}</span>}

        <div className={styles.rangeModalFoot}>
          <button type="button" className="btn ghost" onClick={onClose}>Cancel</button>
          <button type="button" className="btn primary" onClick={apply}>Apply</button>
        </div>
      </div>
    </div>
  );
}
