'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Edit3, Plus, RefreshCw, Trash2 } from 'lucide-react';
import { useAuth } from '../../../context/AuthContext';
import { useStaffNames } from '../../../hooks/use-staff-names';
import { adminExchangeRateService } from '../../../services/admin/admin-exchange-rate.service';
import {
  apiStatus,
  exchangeRateErrorMessage,
  formatEffectiveDate,
  formatRateValue,
  formatUpdatedAt,
  sortByEffectiveDateDesc,
} from '../../../lib/exchange-rates';
import { CmsAccessBlocked, useCmsToast, useLoginRedirect } from '../pages/cmsShared';
import ExchangeRateForm from './ExchangeRateForm';
import DeleteExchangeRateDialog from './DeleteExchangeRateDialog';
import type { ExchangeRate } from '../../../types/exchange-rate.types';

const PAGE_SIZES = [10, 20, 50, 100];

/** Settings → Exchange Rates: list, add, edit and delete (GET/POST/PUT/DELETE /api/v1/admin/exchange-rates). */
export default function ExchangeRatesPanel() {
  const { accessToken } = useAuth();
  const toLogin = useLoginRedirect();
  const { showToast, toastNode } = useCmsToast();

  const [rates, setRates] = useState<ExchangeRate[]>([]);
  const [page, setPage] = useState(0);
  const [size, setSize] = useState(20);
  const [totalPages, setTotalPages] = useState(0);
  const [totalElements, setTotalElements] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState('');
  const [blocked, setBlocked] = useState<401 | 403 | null>(null);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<ExchangeRate | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ExchangeRate | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');
  const loadId = useRef(0);

  const staffName = useStaffNames(rates.map((rate) => rate.updatedBy));

  const load = useCallback(async (targetPage: number, targetSize: number) => {
    const id = ++loadId.current;
    setLoading(true);
    setError('');
    try {
      const result = await adminExchangeRateService.list(targetPage, targetSize, accessToken);
      if (id !== loadId.current) return;
      // A delete can empty the last page: step back to the new last page.
      if (result.content.length === 0 && targetPage > 0 && result.totalPages > 0 && targetPage >= result.totalPages) {
        setPage(result.totalPages - 1);
        return;
      }
      setRates(sortByEffectiveDateDesc(result.content));
      setTotalPages(result.totalPages);
      setTotalElements(result.totalElements);
      setBlocked(null);
      setLoaded(true);
    } catch (err: unknown) {
      if (id !== loadId.current) return;
      const status = apiStatus(err);
      if (status === 401 || status === 403) {
        setBlocked(status);
      } else {
        setError(exchangeRateErrorMessage(err, 'Failed to load exchange rates.'));
      }
    } finally {
      if (id === loadId.current) setLoading(false);
    }
  }, [accessToken]);

  useEffect(() => {
    void load(page, size);
  }, [load, page, size]);

  const reload = useCallback(() => { void load(page, size); }, [load, page, size]);

  const openAdd = () => { setEditing(null); setFormOpen(true); };
  const openEdit = (rate: ExchangeRate) => { setEditing(rate); setFormOpen(true); };
  const closeForm = useCallback(() => setFormOpen(false), []);

  const handleSaved = (_saved: ExchangeRate, message: string) => {
    showToast('success', message);
    // Newest effective date first: a new rate usually lands on page 1.
    if (!editing && page !== 0) setPage(0);
    else reload();
  };

  const confirmDelete = async () => {
    if (!deleteTarget || deleting) return;
    if (!accessToken) { toLogin(); return; }
    setDeleting(true);
    setDeleteError('');
    try {
      await adminExchangeRateService.remove(deleteTarget.id, accessToken);
      showToast('success', `Exchange rate from ${formatEffectiveDate(deleteTarget.effectiveDate)} deleted.`);
      setDeleteTarget(null);
      reload();
    } catch (err: unknown) {
      const status = apiStatus(err);
      if (status === 401) { toLogin(); return; }
      if (status === 404) {
        setDeleteTarget(null);
        showToast('error', exchangeRateErrorMessage(err, ''));
        reload();
        return;
      }
      setDeleteError(exchangeRateErrorMessage(err, 'Failed to delete the exchange rate.'));
    } finally {
      setDeleting(false);
    }
  };

  if (blocked) {
    return (
      <section className="settings-panel exchange-rates-panel" aria-label="Exchange Rates">
        {blocked === 403 ? (
          <div className="panel cms-blocked" role="alert">
            <div>
              <b>Access denied</b>
              <span>Exchange rates can only be managed by ADMIN or SUPER_ADMIN accounts.</span>
            </div>
          </div>
        ) : <CmsAccessBlocked status={401} />}
      </section>
    );
  }

  return (
    <section className="settings-panel exchange-rates-panel" aria-label="Exchange Rates">
      {toastNode}
      <div className="exchange-rates-head">
        <div>
          <h2>Exchange Rates</h2>
          <p className="muted">Rupees (INR) for one US dollar (USD). Each rate is used from its effective date until the next rate.</p>
        </div>
        <div className="exchange-rates-actions">
          <button type="button" className="btn ghost small" onClick={reload} disabled={loading} aria-label="Refresh exchange rates">
            <RefreshCw size={14} className={loading ? 'spin' : undefined} /> Refresh
          </button>
          <button type="button" className="btn primary small" onClick={openAdd}>
            <Plus size={14} /> Add New Exchange Rate
          </button>
        </div>
      </div>

      {error && (
        <div className="auth-error exchange-rates-error" role="alert">
          <span>{error}</span>
          <button type="button" className="btn ghost small" onClick={reload} disabled={loading}>Retry</button>
        </div>
      )}

      <div className="table-wrap">
        <table className="data-table exchange-rates-table">
          <thead>
            <tr>
              <th>Effective Date</th>
              <th>Base Currency</th>
              <th>Target Currency</th>
              <th className="text-right">Exchange Rate</th>
              <th>Note</th>
              <th>Last Updated</th>
              <th className="text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading && !loaded ? (
              Array.from({ length: 4 }).map((_, row) => (
                <tr key={`fx-skeleton-${row}`}>
                  {Array.from({ length: 7 }).map((__, column) => (
                    <td key={column}><span className="skeleton" style={{ width: column === 5 ? 130 : 60, height: 11 }} /></td>
                  ))}
                </tr>
              ))
            ) : rates.length === 0 ? (
              <tr>
                <td colSpan={7}>
                  <div className="payment-empty">
                    <b>{error ? 'Exchange rates could not be loaded' : 'No exchange rates configured'}</b>
                    <span>{error ? 'Use Retry to try again.' : 'Add a rate with the date it starts to apply.'}</span>
                    {!error && (
                      <button type="button" className="btn primary small" onClick={openAdd}>
                        <Plus size={14} /> Add New Exchange Rate
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ) : (
              rates.map((rate) => {
                const editor = rate.updatedBy ? staffName(rate.updatedBy) : null;
                return (
                  <tr key={rate.id} className={loading ? 'is-refreshing' : undefined}>
                    <td><b>{formatEffectiveDate(rate.effectiveDate)}</b></td>
                    <td><span className="mono">{rate.baseCurrency || '—'}</span></td>
                    <td><span className="mono">{rate.quoteCurrency || '—'}</span></td>
                    <td className="text-right"><b>{formatRateValue(rate.rate)}</b></td>
                    <td><span className="exchange-rate-note" title={rate.note || undefined}>{rate.note || <span className="muted">—</span>}</span></td>
                    <td>
                      <span className="exchange-rate-updated">
                        {formatUpdatedAt(rate.updatedAt)}
                        {rate.updatedBy && <small className="muted">by {editor ?? '…'}</small>}
                      </span>
                    </td>
                    <td>
                      <div className="row-actions exchange-rate-row-actions">
                        <button type="button" className="icon-btn" onClick={() => openEdit(rate)} aria-label={`Edit rate from ${formatEffectiveDate(rate.effectiveDate)}`} title="Edit">
                          <Edit3 size={14} />
                        </button>
                        <button
                          type="button"
                          className="icon-btn danger"
                          onClick={() => { setDeleteError(''); setDeleteTarget(rate); }}
                          aria-label={`Delete rate from ${formatEffectiveDate(rate.effectiveDate)}`}
                          title="Delete"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      <div className="payment-pagination exchange-rates-pagination">
        <div>
          Page <b>{totalPages === 0 ? 0 : page + 1}</b> of <b>{totalPages}</b>
          {' '}· {totalElements} rate{totalElements === 1 ? '' : 's'}
        </div>
        <div className="exchange-rates-pagination-controls">
          <select
            value={size}
            onChange={(event) => { setSize(Number(event.target.value)); setPage(0); }}
            aria-label="Rows per page"
            disabled={loading}
          >
            {PAGE_SIZES.map((option) => <option key={option} value={option}>{option} / page</option>)}
          </select>
          <button type="button" className="btn ghost small" disabled={page <= 0 || loading} onClick={() => setPage((p) => p - 1)}>
            <ChevronLeft size={14} /> Prev
          </button>
          <button type="button" className="btn ghost small" disabled={page + 1 >= totalPages || loading} onClick={() => setPage((p) => p + 1)}>
            Next <ChevronRight size={14} />
          </button>
        </div>
      </div>

      <ExchangeRateForm
        open={formOpen}
        rate={editing}
        knownRates={rates}
        token={accessToken}
        onClose={closeForm}
        onSaved={handleSaved}
        onUnauthorized={toLogin}
        onStale={reload}
      />
      <DeleteExchangeRateDialog
        rate={deleteTarget}
        deleting={deleting}
        error={deleteError}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => void confirmDelete()}
      />
    </section>
  );
}
