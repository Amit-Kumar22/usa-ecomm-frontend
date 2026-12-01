'use client';

import React, { useEffect, useState } from 'react';
import { useAuth } from '../../../context/AuthContext';
import { accountService } from '../../../services/account.service';

interface Address { id?: string | number; label?: string; line1?: string; city?: string; state?: string; zip?: string; [k: string]: unknown; }

export default function AddressesPage() {
  const { accessToken } = useAuth();
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [form, setForm] = useState<Address>({ label: 'Home', line1: '', city: '', state: '', zip: '' });
  const [editing, setEditing] = useState<string | number | null>(null);

  const load = () => {
    setLoading(true);
    accountService.addresses(accessToken)
      .then((raw: any) => setAddresses(raw?.data ?? raw ?? []))
      .catch(() => setError('Address API pending backend integration'))
      .finally(() => setLoading(false));
  };
  useEffect(load, [accessToken]);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      if (editing) await accountService.updateAddress(editing, form, accessToken);
      else await accountService.createAddress(form, accessToken);
      setForm({ label: 'Home', line1: '', city: '', state: '', zip: '' });
      setEditing(null);
      load();
    } catch (err: any) { setError(err?.message || 'Save failed'); }
  };

  const remove = async (id: string | number) => {
    try { await accountService.deleteAddress(id, accessToken); load(); }
    catch (err: any) { setError(err?.message || 'Delete failed'); }
  };

  return (
    <div className="account-card">
      <h2>Saved Addresses</h2>
      {error && <div className="auth-error" style={{ marginBottom: 12 }}>{error}</div>}
      <div className="data-list" style={{ marginBottom: 20 }}>
        {loading ? <p className="muted">Loading...</p> : addresses.length === 0 ? <p className="muted">No saved addresses yet.</p> :
          addresses.map((a) => (
            <div className="data-row" key={a.id}>
              <div><b>{a.label || 'Address'}</b><small>{a.line1}, {a.city}, {a.state} {a.zip}</small></div>
              <div className="row-actions">
                <button className="icon-btn" onClick={() => { setEditing(a.id ?? null); setForm(a); }}>Edit</button>
                <button className="icon-btn danger" onClick={() => a.id && remove(a.id)}>Delete</button>
              </div>
            </div>
          ))}
      </div>
      <form className="account-grid" onSubmit={save}>
        <label className="field">Label<input value={form.label} onChange={(e) => setForm({ ...form, label: e.target.value })} /></label>
        <label className="field">Street address<input value={form.line1} onChange={(e) => setForm({ ...form, line1: e.target.value })} required /></label>
        <label className="field">City<input value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} /></label>
        <label className="field">State<input value={form.state} onChange={(e) => setForm({ ...form, state: e.target.value })} /></label>
        <label className="field">ZIP<input value={form.zip} onChange={(e) => setForm({ ...form, zip: e.target.value })} /></label>
        <div className="btn-row" style={{ gridColumn: '1 / -1' }}>
          <button className="btn primary">{editing ? 'Update address' : 'Add address'}</button>
          {editing && <button type="button" className="btn ghost" onClick={() => { setEditing(null); setForm({ label: 'Home', line1: '', city: '', state: '', zip: '' }); }}>Cancel</button>}
        </div>
      </form>
    </div>
  );
}