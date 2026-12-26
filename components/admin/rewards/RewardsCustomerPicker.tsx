'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Loader2, Search, X } from 'lucide-react';
import { adminUserService } from '../../../services/admin/admin-user.service';
import { adminRewardsError } from '../../../lib/admin-rewards';
import type { AdminUser } from '../../../types/admin-user.types';

export interface PickedCustomer {
  userId: string;
  name: string;
  email: string;
}

interface Props {
  token: string | null;
  selected: PickedCustomer | null;
  onSelect: (customer: PickedCustomer | null) => void;
}

/** Customer search through the same API as Admin → Customers (GET /admin/users?role=CUSTOMER&q=). */
export default function RewardsCustomerPicker({ token, selected, onSelect }: Props) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<AdminUser[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [open, setOpen] = useState(false);
  const boxRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const q = query.trim();
    if (!token || q.length < 2) { setResults([]); setLoading(false); setError(''); return; }
    const controller = new AbortController();
    const timer = setTimeout(() => {
      setLoading(true);
      setError('');
      adminUserService.list({ role: 'CUSTOMER', q, page: 0, size: 10 }, token, controller.signal)
        .then((res) => setResults(res.content))
        .catch((err: unknown) => {
          if ((err as { name?: string })?.name === 'AbortError') return;
          setResults([]);
          setError(adminRewardsError(err, 'Customers could not be searched.'));
        })
        .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    }, 300);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [query, token]);

  useEffect(() => {
    const close = (e: MouseEvent) => { if (boxRef.current && !boxRef.current.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);

  const pick = (u: AdminUser) => {
    onSelect({ userId: u.publicId, name: u.fullName || u.email || 'Customer', email: u.email || '' });
    setQuery('');
    setResults([]);
    setOpen(false);
  };

  return (
    <div className="adm-rw-picker" ref={boxRef}>
      <label className="adm-rw-search">
        <Search size={14} aria-hidden="true" />
        <input
          value={query}
          onChange={(e) => { setQuery(e.target.value); setOpen(true); }}
          onFocus={() => setOpen(true)}
          placeholder={selected ? 'Search another customer by name or email…' : 'Search a customer by name or email…'}
          aria-label="Search customers"
          aria-expanded={open && query.trim().length >= 2}
          aria-controls="adm-rw-results"
          role="combobox"
          aria-autocomplete="list"
        />
        {loading && <Loader2 size={14} className="spin" aria-label="Searching" />}
      </label>
      {open && query.trim().length >= 2 && (
        <ul className="adm-rw-results" id="adm-rw-results" role="listbox">
          {error ? <li className="adm-rw-results-state is-error">{error}</li>
            : loading && results.length === 0 ? <li className="adm-rw-results-state">Searching…</li>
              : results.length === 0 ? <li className="adm-rw-results-state">No customers match “{query.trim()}”.</li>
                : results.map((u) => (
                  <li key={u.publicId} role="option" aria-selected={selected?.userId === u.publicId}>
                    <button type="button" onClick={() => pick(u)}>
                      <b>{u.fullName || '—'}</b>
                      <small>{u.email || u.publicId}</small>
                      {u.status && u.status !== 'ACTIVE' && <span className="badge gray">{String(u.status).toLowerCase()}</span>}
                    </button>
                  </li>
                ))}
        </ul>
      )}
      {selected && (
        <div className="adm-rw-selected">
          <span><b>{selected.name}</b>{selected.email && <small>{selected.email}</small>}</span>
          <button type="button" className="icon-btn" onClick={() => onSelect(null)} aria-label="Clear selected customer"><X size={14} /></button>
        </div>
      )}
    </div>
  );
}
