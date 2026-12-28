'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AlertCircle, Eye, Play, Plus, RefreshCw } from 'lucide-react';
import { useAuth } from '../../../context/AuthContext';
import { isSupportRole } from '../../../lib/authHelpers';
import { adminSubscriptionService } from '../../../services/admin/admin-subscription.service';
import { adminSubscriptionError, planWithActive } from '../../../lib/admin-subscriptions';
import type {
  AdminSubscription,
  AdminSubscriptionCounts,
  AdminSubscriptionPage,
  AdminSubscriptionPlan,
  AdminSubscriptionSettings,
} from '../../../types/admin-subscription.types';
import type { SubscriptionStatus } from '../../../types/subscription.types';
import SubscriptionSettingsCard from './SubscriptionSettingsCard';
import PlansTable from './PlansTable';
import PlanFormModal from './PlanFormModal';
import PlanDetailsModal from './PlanDetailsModal';
import SubscribersTable from './SubscribersTable';
import SubscriptionDetailsModal from './SubscriptionDetailsModal';
import SubscriptionConfirm from './SubscriptionConfirm';
import SubscriptionRunDialog from './SubscriptionRunDialog';
import { useVariantInfo, type VariantLookup } from './useVariantInfo';
import { useCustomers } from './useCustomers';

interface ToastState { type: 'success' | 'error'; message: string }
interface ListQuery { status: SubscriptionStatus | ''; page: number; size: number }

const FILTERS: { value: ListQuery['status']; label: string }[] = [
  { value: '', label: 'All' },
  { value: 'ACTIVE', label: 'Active' },
  { value: 'PAUSED', label: 'Paused' },
  { value: 'CANCELLED', label: 'Cancelled' },
];

export default function AdminSubscriptionsManager() {
  const { accessToken, isAdmin, user, logout } = useAuth();
  // Changes are ADMIN/SUPER_ADMIN; SUPPORT views.
  const canManage = isAdmin;
  const canView = isAdmin || isSupportRole(user?.role);
  const token = canView ? accessToken : null;

  const [toast, setToast] = useState<ToastState | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const showToast = useCallback((type: ToastState['type'], message: string) => {
    setToast({ type, message });
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), type === 'error' ? 8000 : 5000);
  }, []);
  useEffect(() => () => { if (toastTimer.current) clearTimeout(toastTimer.current); }, []);

  const authFailed = useCallback((err: unknown) => {
    if ((err as { status?: unknown } | null)?.status !== 401) return false;
    showToast('error', 'Your session has expired. Please sign in again.');
    logout();
    return true;
  }, [logout, showToast]);

  /* ----- settings ----- */
  const [settings, setSettings] = useState<AdminSubscriptionSettings | null>(null);
  const [settingsLoading, setSettingsLoading] = useState(true);
  const [settingsError, setSettingsError] = useState('');
  const settingsRequest = useRef<AbortController | null>(null);
  const loadSettings = useCallback(async () => {
    if (!token) return;
    settingsRequest.current?.abort();
    const controller = new AbortController();
    settingsRequest.current = controller;
    setSettingsLoading(true);
    setSettingsError('');
    try {
      const next = await adminSubscriptionService.getSubscriptionSettings(token, controller.signal);
      if (!controller.signal.aborted) setSettings(next);
    } catch (err) {
      if (controller.signal.aborted || authFailed(err)) return;
      setSettingsError(adminSubscriptionError(err, 'settings'));
    } finally {
      if (!controller.signal.aborted) setSettingsLoading(false);
    }
  }, [token, authFailed]);
  useEffect(() => { void loadSettings(); return () => settingsRequest.current?.abort(); }, [loadSettings]);

  /* ----- plans ----- */
  const [plans, setPlans] = useState<AdminSubscriptionPlan[] | null>(null);
  const [plansLoading, setPlansLoading] = useState(true);
  const [plansError, setPlansError] = useState('');
  const plansRequest = useRef<AbortController | null>(null);
  const loadPlans = useCallback(async () => {
    if (!token) return;
    plansRequest.current?.abort();
    const controller = new AbortController();
    plansRequest.current = controller;
    setPlansLoading(true);
    setPlansError('');
    try {
      const next = await adminSubscriptionService.getSubscriptionPlans(token, controller.signal);
      if (!controller.signal.aborted) setPlans(next);
    } catch (err) {
      if (controller.signal.aborted || authFailed(err)) return;
      setPlansError(adminSubscriptionError(err, 'plans'));
    } finally {
      if (!controller.signal.aborted) setPlansLoading(false);
    }
  }, [token, authFailed]);
  useEffect(() => { void loadPlans(); return () => plansRequest.current?.abort(); }, [loadPlans]);
  const variantIds = useMemo(() => (plans ?? []).flatMap((plan) => (plan.items ?? []).map((item) => item.variantId)), [plans]);
  const stockVariants = useVariantInfo(variantIds, canManage ? token : null);
  // SUPPORT cannot read the stock list; the names the plans carry are used instead.
  const planVariants = useMemo<VariantLookup>(() => {
    const named = new Map((plans ?? []).flatMap((plan) => plan.items ?? []).filter((item) => item.productName)
      .map((item) => [item.variantId, { productName: item.productName ?? '', variantName: item.variantName ?? '', sku: '' }]));
    return { loading: false, get: (id) => named.get(id) ?? null };
  }, [plans]);
  const variants = canManage ? stockVariants : planVariants;

  /* ----- subscribers ----- */
  const [query, setQuery] = useState<ListQuery>({ status: '', page: 0, size: 20 });
  const [list, setList] = useState<AdminSubscriptionPage | null>(null);
  const [listLoading, setListLoading] = useState(true);
  const [listError, setListError] = useState('');
  const listRequest = useRef<AbortController | null>(null);
  const loadList = useCallback(async () => {
    if (!token) return;
    listRequest.current?.abort();
    const controller = new AbortController();
    listRequest.current = controller;
    setListLoading(true);
    setListError('');
    try {
      const next = await adminSubscriptionService.getAdminSubscriptions(query, token, controller.signal);
      if (controller.signal.aborted) return;
      setList(next);
      if (query.page > 0 && query.page >= next.totalPages) setQuery((prev) => ({ ...prev, page: Math.max(0, next.totalPages - 1) }));
    } catch (err) {
      if (controller.signal.aborted || authFailed(err)) return;
      setList(null);
      setListError(adminSubscriptionError(err, 'subscribers'));
    } finally {
      if (!controller.signal.aborted) setListLoading(false);
    }
  }, [token, query, authFailed]);
  useEffect(() => { void loadList(); return () => listRequest.current?.abort(); }, [loadList]);
  const customerIds = useMemo(() => (list?.content ?? []).map((row) => row.customerId), [list]);
  const customer = useCustomers(customerIds, token);

  /* ----- subscriber totals ----- */
  const [counts, setCounts] = useState<AdminSubscriptionCounts | null>(null);
  const [countsError, setCountsError] = useState(false);
  const countsRequest = useRef<AbortController | null>(null);
  const loadCounts = useCallback(async () => {
    if (!token) return;
    countsRequest.current?.abort();
    const controller = new AbortController();
    countsRequest.current = controller;
    try {
      const next = await adminSubscriptionService.getAdminSubscriptionCounts(token, controller.signal);
      if (controller.signal.aborted) return;
      setCounts(next);
      setCountsError(false);
    } catch (err) {
      if (controller.signal.aborted || authFailed(err)) return;
      setCounts(null);
      setCountsError(true);
    }
  }, [token, authFailed]);
  useEffect(() => { void loadCounts(); return () => countsRequest.current?.abort(); }, [loadCounts]);

  const refreshSubscribers = useCallback(() => { void loadList(); void loadCounts(); }, [loadList, loadCounts]);

  /* ----- dialogs ----- */
  const [form, setForm] = useState<{ plan: AdminSubscriptionPlan | null } | null>(null);
  const [viewPlan, setViewPlan] = useState<AdminSubscriptionPlan | null>(null);
  const [viewSubscription, setViewSubscription] = useState<AdminSubscription | null>(null);
  const [deactivating, setDeactivating] = useState<AdminSubscriptionPlan | null>(null);
  const [running, setRunning] = useState(false);
  const [busyPlanId, setBusyPlanId] = useState<string | null>(null);
  const togglingRef = useRef(false);

  const setPlanActive = async (plan: AdminSubscriptionPlan, active: boolean) => {
    if (togglingRef.current) return;
    togglingRef.current = true;
    setBusyPlanId(plan.planId);
    try {
      // The PUT replaces the whole plan: start from the saved version, not from an old copy on screen.
      const current = (await adminSubscriptionService.getSubscriptionPlans(token)).find((p) => p.planId === plan.planId);
      if (!current) {
        showToast('error', 'This plan no longer exists.');
      } else {
        const saved = await adminSubscriptionService.updateSubscriptionPlan(plan.planId, planWithActive(current, active), token);
        if (saved?.active === active) showToast('success', active ? `“${plan.name}” is active and open to new subscribers.` : `“${plan.name}” is inactive. Its subscriptions pause when their next box is due.`);
        else showToast('error', 'The change is not confirmed. Check the plan’s status.');
      }
      await loadPlans();
    } catch (err) {
      if (authFailed(err)) return;
      showToast('error', adminSubscriptionError(err, 'updatePlan'));
      void loadPlans();
    } finally {
      togglingRef.current = false;
      setBusyPlanId(null);
      setDeactivating(null);
    }
  };

  const setStatus = (status: ListQuery['status']) => setQuery((prev) => (prev.status === status ? prev : { ...prev, status, page: 0 }));

  if (!canView) {
    return (
      <>
        <h1 className="page-title">Subscription Boxes</h1>
        <div className="auth-error combo-page-error" role="alert"><span><AlertCircle size={14} /> You do not have permission to view subscription boxes.</span></div>
      </>
    );
  }

  const planCounts = plans && { total: plans.length, active: plans.filter((plan) => plan.active).length };
  const cards = [
    { key: 'plans', label: 'Total Plans', value: planCounts?.total, failed: Boolean(plansError) },
    { key: 'live', label: 'Active Plans', value: planCounts?.active, failed: Boolean(plansError) },
    { key: 'active', label: 'Active Subscribers', value: counts?.active, failed: countsError },
    { key: 'paused', label: 'Paused Subscribers', value: counts?.paused, failed: countsError },
    { key: 'cancelled', label: 'Cancelled Subscribers', value: counts?.cancelled, failed: countsError },
  ];
  const failure = (message: string, retry: () => void) => (
    <div className="auth-error combo-page-error adm-gc-inset" role="alert">
      <span><AlertCircle size={14} /> {message}</span>
      <button type="button" className="btn ghost small" onClick={retry}>Retry</button>
    </div>
  );

  return (
    <div className="adm-sub">
      <div className="combo-page-head">
        <div>
          <h1 className="page-title">Subscription Boxes</h1>
          <p className="page-sub" style={{ marginBottom: 0 }}>Set the rules, manage plans and follow subscribers.</p>
        </div>
        {canManage && (
          <div className="combo-page-actions">
            <button type="button" className="btn ghost" onClick={() => setRunning(true)}><Play size={14} /> Run Subscription Now</button>
            <button type="button" className="btn primary" onClick={() => setForm({ plan: null })}><Plus size={15} /> Create Subscription Plan</button>
          </div>
        )}
      </div>

      {!canManage && <div className="apo-readonly" role="note"><Eye size={13} /> View only: only ADMIN and SUPER_ADMIN can change plans or settings.</div>}

      {toast && <div className={`toast ${toast.type}`} role={toast.type === 'error' ? 'alert' : 'status'}>{toast.message}</div>}

      <div className="adm-sub-stats">
        {cards.map((card) => (
          <div key={card.key} className={`adm-sub-stat is-${card.key}`}>
            <span>{card.label}</span>
            {card.value !== undefined ? <b>{card.value.toLocaleString('en-US')}</b> : card.failed ? <b title="Could not be loaded">—</b> : <i className="skeleton adm-gc-stat-skel" />}
          </div>
        ))}
      </div>

      <SubscriptionSettingsCard canEdit={canManage} token={token} settings={settings} loading={settingsLoading} loadError={settingsError} onReload={loadSettings} onSaved={setSettings} onToast={showToast} onAuthError={authFailed} />

      <section className="panel adm-sub-panel">
        <div className="panel-head">
          <h3>Subscription Plans{plans ? ` (${plans.length})` : ''}</h3>
          <div className="panel-actions"><button type="button" className="btn ghost small" onClick={() => void loadPlans()} disabled={plansLoading}><RefreshCw size={13} className={plansLoading ? 'spin' : undefined} /> Refresh</button></div>
        </div>
        {plansError && failure(plansError, () => void loadPlans())}
        {(plans || !plansError) && <PlansTable canManage={canManage} plans={plans} loading={plansLoading} variants={variants} busyId={busyPlanId} onView={setViewPlan} onEdit={(plan) => setForm({ plan })} onToggle={(plan) => (plan.active ? setDeactivating(plan) : void setPlanActive(plan, true))} />}
      </section>

      <section className="panel adm-sub-panel">
        <div className="panel-head">
          <h3>Subscribers{list ? ` (${list.totalElements})` : ''}</h3>
          <div className="panel-actions combo-filters adm-sub-filters">
            <div className="adm-rw-segment" role="group" aria-label="Filter subscribers by status">
              {FILTERS.map((filter) => <button key={filter.label} type="button" className={query.status === filter.value ? 'is-active' : ''} aria-pressed={query.status === filter.value} onClick={() => setStatus(filter.value)}>{filter.label}</button>)}
            </div>
            <button type="button" className="btn ghost small" onClick={refreshSubscribers} disabled={listLoading}><RefreshCw size={13} className={listLoading ? 'spin' : undefined} /> Refresh</button>
          </div>
        </div>
        {listError ? failure(listError, refreshSubscribers) : (
          <SubscribersTable
            list={list}
            loading={listLoading || !list}
            filtered={Boolean(query.status)}
            page={query.page}
            size={query.size}
            customer={customer}
            onPageChange={(page) => setQuery((prev) => ({ ...prev, page }))}
            onSizeChange={(size) => setQuery((prev) => ({ ...prev, size, page: 0 }))}
            onView={setViewSubscription}
          />
        )}
      </section>

      {viewPlan && <PlanDetailsModal plan={viewPlan} token={token} variants={variants} onClose={() => setViewPlan(null)} onEdit={canManage ? () => { setForm({ plan: viewPlan }); setViewPlan(null); } : undefined} />}
      {form && <PlanFormModal plan={form.plan} token={token} variants={variants} onClose={() => setForm(null)} onSaved={(message) => { setForm(null); showToast('success', message); void loadPlans(); }} onStale={() => void loadPlans()} onAuthError={authFailed} />}
      {viewSubscription && <SubscriptionDetailsModal subscription={viewSubscription} customer={customer(viewSubscription.customerId)} onClose={() => setViewSubscription(null)} />}
      {deactivating && (
        <SubscriptionConfirm title={`Deactivate “${deactivating.name}”?`} confirmLabel="Deactivate" busyLabel="Deactivating…" danger busy={busyPlanId === deactivating.planId} onCancel={() => setDeactivating(null)} onConfirm={() => void setPlanActive(deactivating, false)}>
          The plan leaves the website, and its current subscriptions are paused when their next box is due.
        </SubscriptionConfirm>
      )}
      {running && <SubscriptionRunDialog token={token} enabled={settings?.enabled !== false} onClose={() => setRunning(false)} onRan={refreshSubscribers} onAuthError={authFailed} />}
    </div>
  );
}
