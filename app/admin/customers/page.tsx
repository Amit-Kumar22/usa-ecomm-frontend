'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import AdminLayout from '../../../components/admin/AdminLayout';
import { adminUserService } from '../../../services/admin/admin-user.service';
import { useAuth } from '../../../context/AuthContext';
import type { AdminUser } from '../../../types/admin-user.types';

const PAGE_SIZE = 20;

function CustomersInner() {
  const { accessToken } = useAuth();
  const [query, setQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [page, setPage] = useState(0);
  const [rows, setRows] = useState<AdminUser[]>([]);
  const [totalElements, setTotalElements] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQuery(query.trim());
      setPage(0);
    }, 300);
    return () => clearTimeout(timer);
  }, [query]);

  useEffect(() => {
    if (!accessToken) return;
    const controller = new AbortController();
    setLoading(true);
    setError('');
    adminUserService
      .list({ role: 'CUSTOMER', q: debouncedQuery, page, size: PAGE_SIZE }, accessToken, controller.signal)
      .then((res) => {
        setRows(res.content);
        setTotalElements(res.totalElements);
        setTotalPages(res.totalPages);
      })
      .catch((err: any) => {
        if (err?.name === 'AbortError') return;
        setRows([]);
        setError(err?.message || 'Could not load customers.');
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [accessToken, debouncedQuery, page]);

  return (
    <>
      <h1 className="page-title">Customers</h1>
      <p className="page-sub">View and search registered customers.</p>
      {error && <div className="auth-error" style={{ marginBottom: 16 }}>{error}</div>}
      <div className="panel">
        <div className="panel-head">
          <h3>All customers ({totalElements})</h3>
          <div className="panel-actions">
            <input placeholder="Search name / email / phone..." value={query} onChange={(e) => setQuery(e.target.value)} />
          </div>
        </div>
        <div className="table-wrap">
          <table className="data-table">
            <thead><tr><th>Name</th><th>Email</th><th>Phone</th><th>Joined</th><th>Status</th><th>Rewards</th></tr></thead>
            <tbody>
              {loading ? <tr><td colSpan={6} className="muted">Loading...</td></tr> :
                rows.length === 0 ? <tr><td colSpan={6} className="muted">No customers.</td></tr> :
                rows.map((c) => (
                  <tr key={c.publicId}>
                    <td>{c.fullName || '—'}</td>
                    <td>{c.email || '—'}</td>
                    <td>{c.phone || '—'}</td>
                    <td>{c.createdAt ? new Date(c.createdAt).toLocaleDateString() : '—'}</td>
                    <td>{c.status ? c.status.replace(/_/g, ' ').toLowerCase() : '—'}</td>
                    <td><Link className="btn ghost small" href={`/admin/rewards?user=${encodeURIComponent(c.publicId)}`}>View rewards</Link></td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
        {totalPages > 1 && (
          <div className="panel-actions" style={{ justifyContent: 'flex-end', gap: 8, padding: 12 }}>
            <button type="button" disabled={page === 0 || loading} onClick={() => setPage((p) => p - 1)}>Previous</button>
            <span className="muted">Page {page + 1} of {totalPages}</span>
            <button type="button" disabled={page + 1 >= totalPages || loading} onClick={() => setPage((p) => p + 1)}>Next</button>
          </div>
        )}
      </div>
    </>
  );
}

export default function AdminCustomersPage() {
  return <AdminLayout><CustomersInner /></AdminLayout>;
}
