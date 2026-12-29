'use client';

import React, { useCallback, useEffect, useState } from 'react';
import PageSummary from '../../../../components/admin/PageSummary';
import { Plus } from 'lucide-react';
import AdminLayout from '../../../../components/admin/AdminLayout';
import AdminRowActions from '../../../../components/admin/AdminRowActions';
import { useAuth } from '../../../../context/AuthContext';
import { warehouseService } from '../../../../services/inventory/warehouse.service';
import type { Warehouse, WarehouseRequest } from '../../../../types/inventory.types';

const WAREHOUSE_TYPES = ['ORIGIN', 'FULFILMENT_HUB'];

function WarehousesInner() {
  const { accessToken } = useAuth();
  const [rows, setRows] = useState<Warehouse[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');

  const [query, setQuery] = useState('');
  const [page, setPage] = useState(0);
  const [size, setSize] = useState(10);

  const [modalOpen, setModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState<'create' | 'edit' | 'view'>('create');
  const [selected, setSelected] = useState<Warehouse | null>(null);

  // form state
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [type, setType] = useState('FULFILMENT_HUB');
  const [active, setActive] = useState(true);
  const [addressLine1, setAddressLine1] = useState('');
  const [addressLine2, setAddressLine2] = useState('');
  const [city, setCity] = useState('');
  const [region, setRegion] = useState('');
  const [postalCode, setPostalCode] = useState('');
  const [countryCode, setCountryCode] = useState('IN');
  const [timeZone, setTimeZone] = useState('Asia/Kolkata');
  const [contactName, setContactName] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [contactPhone, setContactPhone] = useState('');

  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3000);
  };

  const load = useCallback(async () => {
    if (!accessToken) return;
    setLoading(true);
    setError('');
    try {
      const list = await warehouseService.list(accessToken);
      setRows(Array.isArray(list) ? list : []);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to load warehouses');
    } finally {
      setLoading(false);
    }
  }, [accessToken]);

  useEffect(() => {
    load();
  }, [load]);

  const filtered = rows.filter((w) => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return (
      w.name?.toLowerCase().includes(q) ||
      w.code?.toLowerCase().includes(q) ||
      w.city?.toLowerCase().includes(q) ||
      w.region?.toLowerCase().includes(q)
    );
  });

  const totalElements = filtered.length;
  const totalPages = Math.max(1, Math.ceil(totalElements / size));
  const safePage = Math.min(page, Math.max(0, totalPages - 1));
  const paged = filtered.slice(safePage * size, safePage * size + size);

  const resetForm = (w?: Warehouse | null) => {
    setName(w?.name ?? '');
    setCode(w?.code ?? '');
    setType(w?.type ?? 'FULFILMENT_HUB');
    setActive(w?.active ?? true);
    setAddressLine1(w?.addressLine1 ?? '');
    setAddressLine2(w?.addressLine2 ?? '');
    setCity(w?.city ?? '');
    setRegion(w?.region ?? '');
    setPostalCode(w?.postalCode ?? '');
    setCountryCode(w?.countryCode ?? 'IN');
    setTimeZone(w?.timeZone ?? 'Asia/Kolkata');
    setContactName(w?.contactName ?? '');
    setContactEmail(w?.contactEmail ?? '');
    setContactPhone(w?.contactPhone ?? '');
  };

  const openModal = (mode: 'create' | 'edit' | 'view', w: Warehouse | null = null) => {
    setModalMode(mode);
    setSelected(w);
    resetForm(w);
    setFormError('');
    setModalOpen(true);
  };

  const buildPayload = (): WarehouseRequest => ({
    active,
    addressLine1: addressLine1.trim() || undefined,
    addressLine2: addressLine2.trim() || undefined,
    city: city.trim() || undefined,
    code: code.trim(),
    contactEmail: contactEmail.trim() || undefined,
    contactName: contactName.trim() || undefined,
    contactPhone: contactPhone.trim() || undefined,
    countryCode: countryCode.trim() || undefined,
    name: name.trim(),
    postalCode: postalCode.trim() || undefined,
    region: region.trim() || undefined,
    timeZone: timeZone.trim() || undefined,
    type,
  });

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    if (!name.trim() || !code.trim()) {
      setFormError('Name and code are required.');
      return;
    }
    setSaving(true);
    setFormError('');
    try {
      const payload = buildPayload();
      if (selected?.publicId && modalMode === 'edit') {
        await warehouseService.update(selected.publicId, payload, accessToken);
        showToast('Warehouse updated.');
      } else {
        await warehouseService.create(payload, accessToken);
        showToast('Warehouse created.');
      }
      setModalOpen(false);
      load();
    } catch (err: unknown) {
      setFormError(err instanceof Error ? err.message : 'Failed to save warehouse');
    } finally {
      setSaving(false);
    }
  };

  const isReadOnly = modalMode === 'view';

  return (
    <>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap', marginBottom: 18 }}>
        <div>
          <h1 className="page-title">Warehouses</h1>
          <p className="page-sub" style={{ marginBottom: 0 }}>Manage warehouse locations and contact details.</p>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button type="button" className="btn primary" onClick={() => openModal('create', null)}>
            <Plus size={16} /> Add Warehouse
          </button>
        </div>
      </div>

      {error && <div className="auth-error" style={{ marginBottom: 16 }}>{error}</div>}
      {toast && <div className="auth-success" style={{ marginBottom: 16 }}>{toast}</div>}

      <div className="panel">
        <div className="panel-head">
          <h3>Warehouses ({totalElements})</h3>
          <div className="panel-actions" style={{ gap: 8 }}>
            <input
              placeholder="Search name, code, city..."
              value={query}
              onChange={(e) => { setQuery(e.target.value); setPage(0); }}
              style={{ minWidth: 210 }}
            />
          </div>
        </div>

        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Code</th>
                <th>Type</th>
                <th>City</th>
                <th>Region</th>
                <th>Status</th>
                <th className="text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={7} className="muted" style={{ textAlign: 'center', padding: 28 }}>Loading warehouses...</td></tr>
              ) : error && rows.length === 0 ? (
                <tr><td colSpan={7} className="muted" style={{ textAlign: 'center', padding: 32 }}>Warehouses could not be loaded.</td></tr>
              ) : paged.length === 0 ? (
                <tr><td colSpan={7} className="muted" style={{ textAlign: 'center', padding: 32 }}>No warehouses found.</td></tr>
              ) : (
                paged.map((w) => (
                  <tr key={w.publicId}>
                    <td style={{ fontWeight: 600 }}>{w.name}</td>
                    <td style={{ fontFamily: 'monospace', fontSize: 12 }}>{w.code}</td>
                    <td><span className="badge">{w.type || '—'}</span></td>
                    <td>{w.city || '—'}</td>
                    <td>{w.region || '—'}</td>
                    <td><span className={`badge ${w.active === false ? 'red' : 'green'}`}>{w.active === false ? 'Inactive' : 'Active'}</span></td>
                    <td>
                      <AdminRowActions
                        view={{ onClick: () => openModal('view', w), title: 'View details', icon: 'View' }}
                        menuLabel={`More actions for ${w.name || 'warehouse'}`}
                        items={[
                          { label: 'Edit warehouse', onClick: () => openModal('edit', w) },
                        ]}
                      />
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginTop: 16, flexWrap: 'wrap', fontSize: 13, color: 'var(--muted)' }}>
          <div><PageSummary loading={loading} total={totalElements} error={error}>Showing page <b>{totalPages === 0 ? 0 : safePage + 1}</b> of <b>{totalPages}</b> ({totalElements} total)</PageSummary></div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <select value={size} onChange={(e) => { setSize(Number(e.target.value)); setPage(0); }} style={{ border: '1px solid var(--line)', borderRadius: 8, padding: '6px 10px' }}>
              <option value={10}>10 / page</option>
              <option value={20}>20 / page</option>
              <option value={50}>50 / page</option>
            </select>
            <button type="button" className="btn ghost small" disabled={safePage <= 0 || loading} onClick={() => setPage(safePage - 1)}>Prev</button>
            <button type="button" className="btn ghost small" disabled={safePage + 1 >= totalPages || loading} onClick={() => setPage(safePage + 1)}>Next</button>
          </div>
        </div>
      </div>

      {modalOpen && (
        <div className="modal-backdrop" onClick={() => !saving && setModalOpen(false)}>
          <form className="modal" onClick={(e) => e.stopPropagation()} onSubmit={handleSave} style={{ maxWidth: 640 }}>
            <h3>{modalMode === 'create' ? 'Add Warehouse' : modalMode === 'view' ? (selected?.name || 'Warehouse Details') : `Edit: ${selected?.name || 'Warehouse'}`}</h3>
            {modalMode === 'view' && selected && (
              <div style={{ marginBottom: 12 }}>
                <button type="button" className="btn ghost small" onClick={() => setModalMode('edit')}>Edit</button>
              </div>
            )}
            {formError && <div className="auth-error" style={{ marginBottom: 12 }}>{formError}</div>}

            <div className="modal-grid">
              <label className="field">
                Name *
                <input value={name} disabled={isReadOnly} onChange={(e) => setName(e.target.value)} required />
              </label>
              <label className="field">
                Code *
                <input value={code} disabled={isReadOnly} onChange={(e) => setCode(e.target.value)} required />
              </label>
              <label className="field">
                Type
                <select value={type} disabled={isReadOnly} onChange={(e) => setType(e.target.value)}>
                  {WAREHOUSE_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
                </select>
              </label>
              <label className="field">
                Status
                <select value={active ? 'true' : 'false'} disabled={isReadOnly} onChange={(e) => setActive(e.target.value === 'true')}>
                  <option value="true">Active</option>
                  <option value="false">Inactive</option>
                </select>
              </label>
              <label className="field" style={{ gridColumn: '1 / -1' }}>
                Address Line 1
                <input value={addressLine1} disabled={isReadOnly} onChange={(e) => setAddressLine1(e.target.value)} />
              </label>
              <label className="field" style={{ gridColumn: '1 / -1' }}>
                Address Line 2
                <input value={addressLine2} disabled={isReadOnly} onChange={(e) => setAddressLine2(e.target.value)} />
              </label>
              <label className="field">
                City
                <input value={city} disabled={isReadOnly} onChange={(e) => setCity(e.target.value)} />
              </label>
              <label className="field">
                Region
                <input value={region} disabled={isReadOnly} onChange={(e) => setRegion(e.target.value)} />
              </label>
              <label className="field">
                Postal Code
                <input value={postalCode} disabled={isReadOnly} onChange={(e) => setPostalCode(e.target.value)} />
              </label>
              <label className="field">
                Country Code
                <input value={countryCode} disabled={isReadOnly} onChange={(e) => setCountryCode(e.target.value)} />
              </label>
              <label className="field">
                Time Zone
                <input value={timeZone} disabled={isReadOnly} onChange={(e) => setTimeZone(e.target.value)} />
              </label>
              <label className="field">
                Contact Name
                <input value={contactName} disabled={isReadOnly} onChange={(e) => setContactName(e.target.value)} />
              </label>
              <label className="field">
                Contact Email
                <input type="email" value={contactEmail} disabled={isReadOnly} onChange={(e) => setContactEmail(e.target.value)} />
              </label>
              <label className="field">
                Contact Phone
                <input value={contactPhone} disabled={isReadOnly} onChange={(e) => setContactPhone(e.target.value)} />
              </label>
            </div>

            <div className="modal-actions">
              <button data-modal-close type="button" className="btn ghost" onClick={() => setModalOpen(false)} disabled={saving}>Close</button>
              {!isReadOnly && (
                <button type="submit" className="btn primary" disabled={saving}>
                  {saving ? 'Saving...' : selected?.publicId ? 'Save Changes' : 'Create Warehouse'}
                </button>
              )}
            </div>
          </form>
        </div>
      )}
    </>
  );
}

export default function AdminWarehousesPage() {
  return (
    <AdminLayout>
      <WarehousesInner />
    </AdminLayout>
  );
}
