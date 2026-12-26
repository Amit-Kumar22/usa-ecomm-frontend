'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Plus, RefreshCw } from 'lucide-react';
import AdminLayout from '../../../components/admin/AdminLayout';
import { useAuth } from '../../../context/AuthContext';
import { adminSaleService } from '../../../services/admin/admin-sale.service';
import type { Sale, SaleStatus } from '../../../types/sale.types';
import { SALE_STATUS_FILTERS, adminSaleError } from '../../../lib/admin-sales';
import SaleTable from '../../../components/admin/sales/SaleTable';
import SaleForm from '../../../components/admin/sales/SaleForm';
import SaleDetails from '../../../components/admin/sales/SaleDetails';
import StopSaleDialog from '../../../components/admin/sales/StopSaleDialog';

interface ToastState {
  type: 'success' | 'error';
  message: string;
}

export default function AdminSalesPage() {
  return (
    <AdminLayout>
      <SalesInner />
    </AdminLayout>
  );
}

function SalesInner() {
  const { accessToken } = useAuth();
  const [rows, setRows] = useState<Sale[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [toast, setToast] = useState<ToastState | null>(null);

  const [status, setStatus] = useState<SaleStatus | ''>('');
  const [page, setPage] = useState(0);
  const [size, setSize] = useState(20);
  const [totalElements, setTotalElements] = useState(0);
  const [totalPages, setTotalPages] = useState(1);

  const [formOpen, setFormOpen] = useState(false);
  const [formSaleId, setFormSaleId] = useState<string | null>(null);
  const [detailsId, setDetailsId] = useState<string | null>(null);

  const [stopTarget, setStopTarget] = useState<Sale | null>(null);
  const [stopping, setStopping] = useState(false);
  const [stopError, setStopError] = useState('');

  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const showToast = useCallback((type: ToastState['type'], message: string) => {
    setToast({ type, message });
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => {
      setToast(null);
      toastTimer.current = null;
    }, 4500);
  }, []);
  useEffect(() => () => { if (toastTimer.current) clearTimeout(toastTimer.current); }, []);

  const loadSeq = useRef(0);
  const loadSales = useCallback(async () => {
    if (!accessToken) return;
    const mine = ++loadSeq.current;
    setLoading(true);
    setError('');
    try {
      const res = await adminSaleService.getAdminSales({ status, page, size }, accessToken);
      if (mine !== loadSeq.current) return;
      const list = Array.isArray(res?.content) ? res.content : [];
      setRows(list);
      setTotalElements(res?.totalElements ?? list.length);
      setTotalPages(Math.max(1, res?.totalPages ?? 1));
    } catch (err) {
      if (mine !== loadSeq.current) return;
      setError(adminSaleError(err, 'Failed to load sales.'));
      setRows([]);
    } finally {
      if (mine === loadSeq.current) setLoading(false);
    }
  }, [accessToken, status, page, size]);

  useEffect(() => {
    void loadSales();
  }, [loadSales]);

  useEffect(() => {
    if (!loading && page > 0 && page >= totalPages) setPage(totalPages - 1);
  }, [loading, page, totalPages]);

  const openForm = (saleId: string | null) => {
    setFormSaleId(saleId);
    setFormOpen(true);
  };

  const openStop = (sale: Sale) => {
    setStopError('');
    setStopTarget(sale);
  };

  const handleConfirmStop = async () => {
    if (!stopTarget || stopping) return;
    setStopping(true);
    setStopError('');
    try {
      const updated = await adminSaleService.stopAdminSale(stopTarget.saleId, accessToken);
      const wasRunning = String(stopTarget.status).toUpperCase() === 'RUNNING';
      setStopTarget(null);
      setDetailsId(null);
      showToast('success', wasRunning ? `"${updated?.name || stopTarget.name}" ended. Prices are back to normal.` : `"${updated?.name || stopTarget.name}" cancelled.`);
      void loadSales();
    } catch (err) {
      const code = (err as { status?: number } | null)?.status;
      if (code === 404 || code === 409) {
        // Gone or already finished: close and refresh so the row shows its real status.
        setStopTarget(null);
        showToast('error', adminSaleError(err, 'This sale has already finished.', 'stop'));
        void loadSales();
      } else {
        setStopError(adminSaleError(err, 'Could not stop the sale.', 'stop'));
      }
    } finally {
      setStopping(false);
    }
  };

  return (
    <>
      <div className="combo-page-head">
        <div>
          <h1 className="page-title">Flash Sales</h1>
          <p className="page-sub" style={{ marginBottom: 0 }}>Schedule a percentage off products or whole categories. Prices change automatically at the start and end.</p>
        </div>
        <div className="combo-page-actions">
          <button type="button" className="btn ghost" onClick={() => void loadSales()} disabled={loading}>
            <RefreshCw size={15} className={loading ? 'spin' : undefined} /> Refresh
          </button>
          <button type="button" className="btn primary" onClick={() => openForm(null)}>
            <Plus size={16} /> Schedule Sale
          </button>
        </div>
      </div>

      {error && (
        <div className="auth-error combo-page-error" role="alert">
          <span>{error}</span>
          <button type="button" className="btn ghost small" onClick={() => void loadSales()}>Retry</button>
        </div>
      )}
      {toast && <div className={`toast ${toast.type}`} role="status">{toast.message}</div>}

      <div className="panel">
        <div className="panel-head">
          <h3>Sales ({totalElements})</h3>
          <div className="panel-actions combo-filters">
            <select value={status} onChange={(e) => { setStatus(e.target.value as SaleStatus | ''); setPage(0); }} aria-label="Filter by status">
              {SALE_STATUS_FILTERS.map((o) => <option key={o.value || 'all'} value={o.value}>{o.label}</option>)}
            </select>
          </div>
        </div>

        <SaleTable
          sales={rows}
          loading={loading}
          page={Math.min(page, Math.max(0, totalPages - 1))}
          size={size}
          totalElements={totalElements}
          totalPages={totalPages}
          onPageChange={setPage}
          onSizeChange={(n) => { setSize(n); setPage(0); }}
          onView={(s) => setDetailsId(s.saleId)}
          onEdit={(s) => openForm(s.saleId)}
          onStop={openStop}
        />
      </div>

      <SaleForm
        open={formOpen}
        saleId={formSaleId}
        token={accessToken}
        onClose={() => setFormOpen(false)}
        onStale={() => void loadSales()}
        onSaved={(sale, mode) => {
          showToast('success', mode === 'create' ? `"${sale.name}" scheduled.` : `"${sale.name}" updated.`);
          void loadSales();
        }}
      />

      <SaleDetails
        open={detailsId !== null}
        saleId={detailsId}
        token={accessToken}
        onClose={() => setDetailsId(null)}
        onEdit={(s) => { setDetailsId(null); openForm(s.saleId); }}
        onStop={openStop}
      />

      <StopSaleDialog
        sale={stopTarget}
        stopping={stopping}
        error={stopError}
        onCancel={() => setStopTarget(null)}
        onConfirm={handleConfirmStop}
      />
    </>
  );
}
