'use client';

import React from 'react';
import PageSummary from '../PageSummary';
import { ChevronLeft, ChevronRight, Edit3, Image as ImageIcon, Trash2 } from 'lucide-react';
import AdminRowActions from '../AdminRowActions';
import type { AdminBanner } from '../../../types/banner.types';

interface BannerTableProps {
  banners: AdminBanner[];
  loading: boolean;
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  onSizeChange: (size: number) => void;
  onView: (banner: AdminBanner) => void;
  onEdit: (banner: AdminBanner) => void;
  onDelete: (banner: AdminBanner) => void;
}

function liveStatusOf(b: AdminBanner): 'LIVE' | 'SCHEDULED' | 'EXPIRED' | 'INACTIVE' {
  if (b.active === false) return 'INACTIVE';
  if (b.live === true) return 'LIVE';
  const now = Date.now();
  if (b.startsAt && new Date(b.startsAt).getTime() > now) return 'SCHEDULED';
  if (b.endsAt && new Date(b.endsAt).getTime() < now) return 'EXPIRED';
  return 'LIVE';
}

function fmt(iso?: string | null) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return '—';
  return d.toLocaleString();
}

export default function BannerTable({
  banners,
  loading,
  page,
  size,
  totalElements,
  totalPages,
  onPageChange,
  onSizeChange,
  onView,
  onEdit,
  onDelete,
}: BannerTableProps) {
  return (
    <>
      <div className="table-wrap">
        <table className="data-table">
          <thead>
            <tr>
              <th>Image</th>
              <th>Title</th>
              <th>Subtitle</th>
              <th>Placement</th>
              <th>Link Type</th>
              <th>Start Date</th>
              <th>End Date</th>
              <th>Sort Order</th>
              <th>Status</th>
              <th>Live Status</th>
              <th className="text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={11} className="muted" style={{ textAlign: 'center', padding: '28px 12px' }}>Loading banners...</td>
              </tr>
            ) : banners.length === 0 ? (
              <tr>
                <td colSpan={11} className="muted" style={{ textAlign: 'center', padding: '32px 12px' }}>No banners match your current filters.</td>
              </tr>
            ) : (
              banners.map((b) => {
                const ls = liveStatusOf(b);
                const badgeClass = ls === 'LIVE' ? 'green' : ls === 'SCHEDULED' ? 'saffron' : ls === 'EXPIRED' ? 'red' : 'red';
                return (
                  <tr key={b.publicId}>
                    <td>
                      {b.imageUrl ? (
                        <img className="thumb" src={b.imageUrl} alt={b.title || 'Banner'} onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = 'none'; }} />
                      ) : (
                        <div className="thumb" style={{ background: 'var(--cream)', border: '1px solid var(--line)', display: 'grid', placeItems: 'center', color: 'var(--muted)' }}>
                          <ImageIcon size={16} />
                        </div>
                      )}
                    </td>
                    <td><div style={{ fontWeight: 600, color: 'var(--ink)' }}>{b.title || '—'}</div></td>
                    <td style={{ maxWidth: 180 }}>
                      <div style={{ fontSize: 13, color: 'var(--muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{b.subtitle || '—'}</div>
                    </td>
                    <td>{b.placement || '—'}</td>
                    <td>{b.linkType || '—'}</td>
                    <td style={{ fontSize: 12 }}>{fmt(b.startsAt)}</td>
                    <td style={{ fontSize: 12 }}>{fmt(b.endsAt)}</td>
                    <td>{b.sortOrder ?? 0}</td>
                    <td>
                      <span className={`badge ${b.active === false ? 'red' : 'green'}`}>{b.active === false ? 'Inactive' : 'Active'}</span>
                    </td>
                    <td>
                      <span className={`badge ${badgeClass}`}>{ls}</span>
                    </td>
                    <td>
                      <AdminRowActions
                        view={{ onClick: () => onView(b), title: 'View details' }}
                        menuLabel={`More actions for ${b.title || 'banner'}`}
                        items={[
                          { label: 'Edit banner', icon: <Edit3 size={14} />, onClick: () => onEdit(b) },
                          { label: 'Delete banner', icon: <Trash2 size={14} />, onClick: () => onDelete(b), danger: true },
                        ]}
                      />
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginTop: 16, flexWrap: 'wrap', fontSize: 13, color: 'var(--muted)' }}>
        <div><PageSummary loading={loading} total={totalElements}>Showing page <b>{totalPages === 0 ? 0 : page + 1}</b> of <b>{totalPages}</b> ({totalElements} total)</PageSummary></div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <select value={size} onChange={(e) => onSizeChange(Number(e.target.value))} aria-label="Rows per page" style={{ border: '1px solid var(--line)', borderRadius: 8, padding: '6px 10px' }}>
            <option value={10}>10 / page</option>
            <option value={20}>20 / page</option>
            <option value={50}>50 / page</option>
          </select>
          <button type="button" className="btn ghost small" disabled={page <= 0 || loading} onClick={() => onPageChange(page - 1)}><ChevronLeft size={14} /> Prev</button>
          <button type="button" className="btn ghost small" disabled={page + 1 >= totalPages || loading} onClick={() => onPageChange(page + 1)}>Next <ChevronRight size={14} /></button>
        </div>
      </div>
    </>
  );
}
