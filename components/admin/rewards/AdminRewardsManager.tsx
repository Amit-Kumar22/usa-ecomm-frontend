'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AlertCircle, Eye, Plus, RefreshCw } from 'lucide-react';
import { useAuth } from '../../../context/AuthContext';
import { normalizeRole } from '../../../lib/authHelpers';
import { adminRewardsService } from '../../../services/admin/admin-rewards.service';
import { adminUserService } from '../../../services/admin/admin-user.service';
import { adminRewardsError } from '../../../lib/admin-rewards';
import type { CustomerRewards, RewardKind, RewardTransaction } from '../../../types/admin-rewards.types';
import RewardsSettingsPanel from './RewardsSettingsPanel';
import RewardsCustomerPicker, { type PickedCustomer } from './RewardsCustomerPicker';
import CustomerRewardsSummary from './CustomerRewardsSummary';
import RewardsAdjustModal from './RewardsAdjustModal';
import RewardsHistoryTable from './RewardsHistoryTable';

type Tab = 'settings' | 'customer' | 'history';
interface ToastState { type: 'success' | 'error'; message: string }

export default function AdminRewardsManager() {
  const { accessToken, isAdmin, user, logout } = useAuth();
  // Swagger roles: settings and adjustments ADMIN/SUPER_ADMIN; balances and history also SUPPORT.
  const canManage = isAdmin;
  const canView = isAdmin || normalizeRole(user?.role).includes('SUPPORT');
  const [tab, setTab] = useState<Tab>(canManage ? 'settings' : 'customer');

  const [toast, setToast] = useState<ToastState | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const showToast = useCallback((type: ToastState['type'], message: string) => {
    setToast({ type, message });
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 5000);
  }, []);
  useEffect(() => () => { if (toastTimer.current) clearTimeout(toastTimer.current); }, []);

  const [customer, setCustomer] = useState<PickedCustomer | null>(null);
  const [rewards, setRewards] = useState<CustomerRewards | null>(null);
  const [rewardsLoading, setRewardsLoading] = useState(false);
  const [rewardsError, setRewardsError] = useState('');
  const [adjustKind, setAdjustKind] = useState<RewardKind | null>(null);

  const [history, setHistory] = useState<RewardTransaction[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState('');
  const [kind, setKind] = useState<RewardKind | ''>('');
  const [page, setPage] = useState(0);
  const [size, setSize] = useState(20);
  const [totalElements, setTotalElements] = useState(0);
  const [totalPages, setTotalPages] = useState(0);

  // The role can arrive after the first render: admins start on Settings unless a tab was chosen.
  const tabChosen = useRef(false);
  const chooseTab = (next: Tab) => { tabChosen.current = true; setTab(next); };
  useEffect(() => {
    if (!canManage && tab === 'settings') setTab('customer');
    else if (canManage && !tabChosen.current && tab !== 'settings') setTab('settings');
  }, [canManage, tab]);

  const authFailed = useCallback((err: unknown) => {
    if ((err as { status?: unknown } | null)?.status === 401) { showToast('error', 'Your session has expired. Please sign in again.'); logout(); return true; }
    return false;
  }, [logout, showToast]);

  /* ----- deep link: /admin/rewards?user=<userId> (from Customers) ----- */
  // Applied once: a renewed token must not bring this customer back after another was chosen.
  const linkApplied = useRef(false);
  useEffect(() => {
    if (!accessToken || linkApplied.current) return;
    linkApplied.current = true;
    const id = new URLSearchParams(window.location.search).get('user');
    if (!id) return;
    chooseTab('customer');
    adminUserService.getById(id, accessToken)
      .then((u) => setCustomer((prev) => prev ?? { userId: u.publicId || id, name: u.fullName || u.email || 'Customer', email: u.email || '' }))
      .catch(() => setCustomer((prev) => prev ?? { userId: id, name: 'Customer', email: '' }));
  }, [accessToken]);

  /* ----- balances (guarded so an old customer's answer never shows under a new one) ----- */
  const rewardsSeq = useRef(0);
  const loadRewards = useCallback(async (quiet = false) => {
    if (!accessToken || !customer) return;
    const mine = ++rewardsSeq.current;
    if (!quiet) { setRewards(null); setRewardsLoading(true); }
    setRewardsError('');
    try {
      const res = await adminRewardsService.getCustomerRewards(customer.userId, accessToken);
      if (mine === rewardsSeq.current) setRewards(res);
    } catch (err) {
      if (mine !== rewardsSeq.current || authFailed(err)) return;
      setRewardsError(adminRewardsError(err, 'This customer’s rewards could not be loaded.'));
    } finally {
      if (mine === rewardsSeq.current) setRewardsLoading(false);
    }
  }, [accessToken, customer, authFailed]);

  const historySeq = useRef(0);
  const loadHistory = useCallback(async () => {
    if (!accessToken || !customer) return;
    const mine = ++historySeq.current;
    setHistoryLoading(true);
    setHistoryError('');
    try {
      const res = await adminRewardsService.getCustomerRewardsHistory(customer.userId, { kind, page, size }, accessToken);
      if (mine !== historySeq.current) return;
      const list = Array.isArray(res?.content) ? res.content : [];
      setHistory(list);
      setTotalElements(typeof res?.totalElements === 'number' ? res.totalElements : list.length);
      setTotalPages(typeof res?.totalPages === 'number' ? res.totalPages : list.length ? 1 : 0);
    } catch (err) {
      if (mine !== historySeq.current || authFailed(err)) return;
      setHistoryError(adminRewardsError(err, 'The history could not be loaded.', 'history'));
    } finally {
      if (mine === historySeq.current) setHistoryLoading(false);
    }
  }, [accessToken, customer, kind, page, size, authFailed]);

  // Switching customers clears everything first.
  useEffect(() => {
    rewardsSeq.current += 1;
    historySeq.current += 1;
    setRewards(null);
    setRewardsError('');
    setHistory([]);
    setHistoryError('');
    setTotalElements(0);
    setTotalPages(0);
    setPage(0);
    setAdjustKind(null);
  }, [customer?.userId]);

  useEffect(() => { if (customer) void loadRewards(); }, [customer, loadRewards]);
  useEffect(() => { if (customer && tab === 'history') void loadHistory(); }, [customer, tab, loadHistory]);
  useEffect(() => {
    if (!historyLoading && page > 0 && totalPages > 0 && page >= totalPages) setPage(totalPages - 1);
  }, [historyLoading, page, totalPages]);

  const onAdjusted = (updated: CustomerRewards | null, message: string) => {
    setAdjustKind(null);
    showToast('success', message);
    if (updated) setRewards(updated);
    void loadRewards(true);
    // History is newest first: go to the first page so the new line shows.
    if (page !== 0) setPage(0); else void loadHistory();
  };

  if (!canView) {
    return (
      <>
        <h1 className="page-title">Rewards &amp; loyalty</h1>
        <div className="auth-error combo-page-error" role="alert"><span><AlertCircle size={14} /> You do not have permission to perform this action.</span></div>
      </>
    );
  }

  const customerHeader = (
    <div className="panel adm-rw-customer-head">
      <RewardsCustomerPicker token={accessToken} selected={customer} onSelect={setCustomer} />
      {customer && (
        <div className="adm-rw-customer-actions">
          <button type="button" className="btn ghost small" onClick={() => { void loadRewards(true); if (tab === 'history') void loadHistory(); }} disabled={rewardsLoading || historyLoading}>
            <RefreshCw size={13} className={rewardsLoading || historyLoading ? 'spin' : undefined} /> Refresh
          </button>
          {canManage && (
            <button type="button" className="btn primary small" onClick={() => setAdjustKind('POINTS')} disabled={!rewards}>
              <Plus size={13} /> Adjust balance
            </button>
          )}
        </div>
      )}
    </div>
  );

  return (
    <>
      <div className="combo-page-head">
        <div>
          <h1 className="page-title">Rewards &amp; loyalty</h1>
          <p className="page-sub" style={{ marginBottom: 0 }}>Points, store credit and referrals: store-wide rules and each customer’s balance.</p>
        </div>
      </div>

      {toast && <div className={`toast ${toast.type}`} role={toast.type === 'error' ? 'alert' : 'status'}>{toast.message}</div>}
      {!canManage && (
        <div className="apo-readonly" role="note"><Eye size={13} /> View only: only ADMIN and SUPER_ADMIN can change settings or adjust balances.</div>
      )}

      <div className="apo-tabs" role="tablist" aria-label="Rewards sections">
        {canManage && <button type="button" role="tab" aria-selected={tab === 'settings'} className={tab === 'settings' ? 'is-active' : ''} onClick={() => chooseTab('settings')}>Rewards settings</button>}
        <button type="button" role="tab" aria-selected={tab === 'customer'} className={tab === 'customer' ? 'is-active' : ''} onClick={() => chooseTab('customer')}>Customer rewards</button>
        <button type="button" role="tab" aria-selected={tab === 'history'} className={tab === 'history' ? 'is-active' : ''} onClick={() => chooseTab('history')}>Transaction history</button>
      </div>

      {tab === 'settings' && canManage && <div role="tabpanel"><RewardsSettingsPanel token={accessToken} canEdit={canManage} onToast={showToast} /></div>}

      {tab === 'customer' && (
        <div role="tabpanel">
          {customerHeader}
          {!customer ? (
            <p className="muted adm-rw-empty">Search for a customer to see their points, store credit and referral details.</p>
          ) : rewardsLoading && !rewards ? (
            <div className="adm-rw-cards" aria-busy="true">{[0, 1, 2].map((i) => <div key={i} className="adm-rw-card"><span className="skeleton adm-rw-skel-big" /><span className="skeleton adm-ret-skel" /><span className="skeleton adm-ret-skel" /></div>)}</div>
          ) : rewardsError ? (
            <div className="auth-error combo-page-error" role="alert">
              <span><AlertCircle size={14} /> {rewardsError}</span>
              <button type="button" className="btn ghost small" onClick={() => void loadRewards()}>Retry</button>
            </div>
          ) : rewards ? (
            <CustomerRewardsSummary rewards={rewards} />
          ) : null}
        </div>
      )}

      {tab === 'history' && (
        <div role="tabpanel">
          {customerHeader}
          {!customer ? (
            <p className="muted adm-rw-empty">Search for a customer to see their points and store credit history.</p>
          ) : (
            <div className="panel">
              <div className="panel-head">
                <h3>History · {customer.name} ({totalElements})</h3>
                <div className="panel-actions combo-filters">
                  <select value={kind} onChange={(e) => { setKind(e.target.value as RewardKind | ''); setPage(0); setHistory([]); }} aria-label="Filter by type">
                    <option value="">All transactions</option>
                    <option value="POINTS">Points</option>
                    <option value="STORE_CREDIT">Store credit</option>
                  </select>
                </div>
              </div>
              {historyError && (
                <div className="auth-error combo-page-error" role="alert">
                  <span><AlertCircle size={14} /> {historyError}</span>
                  <button type="button" className="btn ghost small" onClick={() => void loadHistory()}>Retry</button>
                </div>
              )}
              {!(historyError && history.length === 0) && <RewardsHistoryTable
                rows={history}
                loading={historyLoading}
                page={page}
                size={size}
                totalElements={totalElements}
                totalPages={totalPages}
                onPageChange={setPage}
                onSizeChange={(n) => { setSize(n); setPage(0); }}
              />}
            </div>
          )}
        </div>
      )}

      {adjustKind && customer && canManage && (
        <RewardsAdjustModal customer={customer} rewards={rewards} token={accessToken} initialKind={adjustKind} onClose={() => setAdjustKind(null)} onDone={onAdjusted} />
      )}
    </>
  );
}
