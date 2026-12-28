'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { AlertCircle, Eye, Plus, RefreshCw, Search, TriangleAlert } from 'lucide-react';
import { useAuth } from '../../../context/AuthContext';
import { normalizeRole } from '../../../lib/authHelpers';
import { EXPIRED_SCAN_LIMIT, adminGiftCardService } from '../../../services/admin/admin-gift-card.service';
import { adminGiftCardError } from '../../../lib/admin-gift-cards';
import type {
  AdminGiftCard,
  AdminGiftCardPage,
  AdminGiftCardSettings,
  AdminGiftCardStats,
  AdminGiftCardStatus,
  IssuedGiftCard,
} from '../../../types/admin-gift-card.types';
import GiftCardsTable from './GiftCardsTable';
import GiftCardSettingsPanel from './GiftCardSettingsPanel';
import IssueGiftCardModal from './IssueGiftCardModal';
import GiftCardCodeModal from './GiftCardCodeModal';
import GiftCardDetails from './GiftCardDetails';
import GiftCardActionDialog, { type GiftCardAction } from './GiftCardActionDialog';

const SEARCH_DELAY_MS = 350;
interface ToastState { type: 'success' | 'error'; message: string }
interface ListQuery { q: string; status: AdminGiftCardStatus | ''; page: number; size: number }

export default function AdminGiftCardsManager() {
  const { accessToken, isAdmin, isSuperAdmin, user, logout } = useAuth();
  // Swagger roles: changes ADMIN/SUPER_ADMIN; viewing also SUPPORT.
  const canManage = isAdmin;
  const canView = isAdmin || normalizeRole(user?.role).includes('SUPPORT');
  const token = canView ? accessToken : null;
  const [tab, setTab] = useState<'cards' | 'settings'>('cards');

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

  /* ----- list ----- */
  const [query, setQuery] = useState<ListQuery>({ q: '', status: '', page: 0, size: 20 });
  const [search, setSearch] = useState('');
  const [list, setList] = useState<AdminGiftCardPage | null>(null);
  const [partialScan, setPartialScan] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const q = search.trim();
    const timer = setTimeout(() => setQuery((prev) => (prev.q === q ? prev : { ...prev, q, page: 0 })), SEARCH_DELAY_MS);
    return () => clearTimeout(timer);
  }, [search]);

  const listRequest = useRef<AbortController | null>(null);
  const loadList = useCallback(async () => {
    if (!token) return;
    listRequest.current?.abort();
    const controller = new AbortController();
    listRequest.current = controller;
    setLoading(true);
    setError('');
    try {
      const { q, status, page, size } = query;
      let next: AdminGiftCardPage;
      let partial = false;
      if (status === 'EXPIRED') {
        const scan = await adminGiftCardService.getExpiredGiftCards(q, token, controller.signal);
        partial = !scan.complete;
        next = { content: scan.cards.slice(page * size, (page + 1) * size), page, size, totalElements: scan.cards.length, totalPages: Math.ceil(scan.cards.length / size) };
      } else {
        next = await adminGiftCardService.getGiftCards({ q, status, page, size }, token, controller.signal);
      }
      if (controller.signal.aborted) return;
      setList(next);
      setPartialScan(partial);
      if (page > 0 && page >= next.totalPages) setQuery((prev) => ({ ...prev, page: Math.max(0, next.totalPages - 1) }));
    } catch (err) {
      if (controller.signal.aborted || authFailed(err)) return;
      setList(null);
      setError(adminGiftCardError(err, 'load'));
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }, [token, query, authFailed]);
  useEffect(() => {
    void loadList();
    return () => listRequest.current?.abort();
  }, [loadList]);

  /* ----- statistics ----- */
  const [stats, setStats] = useState<AdminGiftCardStats | null>(null);
  const [statsError, setStatsError] = useState(false);
  const statsRequest = useRef<AbortController | null>(null);
  const loadStats = useCallback(async () => {
    if (!token) return;
    statsRequest.current?.abort();
    const controller = new AbortController();
    statsRequest.current = controller;
    try {
      const next = await adminGiftCardService.getGiftCardStats(token, controller.signal);
      if (controller.signal.aborted) return;
      setStats(next);
      setStatsError(false);
    } catch (err) {
      if (controller.signal.aborted || authFailed(err)) return;
      setStats(null);
      setStatsError(true);
    }
  }, [token, authFailed]);
  useEffect(() => {
    void loadStats();
    return () => statsRequest.current?.abort();
  }, [loadStats]);

  /* ----- settings: the Settings tab and the amount range for issuing ----- */
  const [settings, setSettings] = useState<AdminGiftCardSettings | null>(null);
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
      const next = await adminGiftCardService.getGiftCardSettings(token, controller.signal);
      if (!controller.signal.aborted) setSettings(next);
    } catch (err) {
      if (controller.signal.aborted || authFailed(err)) return;
      setSettingsError(adminGiftCardError(err, 'settings'));
    } finally {
      if (!controller.signal.aborted) setSettingsLoading(false);
    }
  }, [token, authFailed]);
  useEffect(() => {
    void loadSettings();
    return () => settingsRequest.current?.abort();
  }, [loadSettings]);

  /* ----- dialogs ----- */
  const [issuing, setIssuing] = useState(false);
  const [issued, setIssued] = useState<{ result: IssuedGiftCard; emailRequested: boolean } | null>(null);
  // Full codes of cards issued on this visit, for a Super Admin's details view. Memory only: never
  // stored, logged or put in a URL, and gone when the page is left. No API returns a code again.
  const sessionCodes = useRef(new Map<string, string>());
  const [detailsId, setDetailsId] = useState<string | null>(null);
  const [detailsVersion, setDetailsVersion] = useState(0);
  const [action, setAction] = useState<{ type: GiftCardAction; card: AdminGiftCard } | null>(null);

  const refreshAll = useCallback(() => {
    void loadList();
    void loadStats();
    setDetailsVersion((n) => n + 1);
  }, [loadList, loadStats]);

  const onIssued = (result: IssuedGiftCard, emailRequested: boolean) => {
    setIssuing(false);
    if (!result?.code) {
      showToast('error', 'The gift card was issued, but its code was not returned. Disable it and issue a new one.');
      refreshAll();
      return;
    }
    if (isSuperAdmin && result.card?.giftCardId) sessionCodes.current.set(result.card.giftCardId, result.code);
    // The list is read again when the code dialog closes: a failed request can sign the
    // admin out, which would take the code off the screen for good.
    setIssued({ result, emailRequested });
  };

  const onCodeClosed = () => {
    setIssued(null);
    showToast('success', 'Gift card issued.');
    void loadStats();
    // Newest first: show the new card.
    if (query.page === 0 && !query.q && !query.status) void loadList();
    else { setSearch(''); setQuery((prev) => ({ ...prev, q: '', status: '', page: 0 })); }
  };

  if (!canView) {
    return (
      <>
        <h1 className="page-title">Gift cards</h1>
        <div className="auth-error combo-page-error" role="alert"><span><AlertCircle size={14} /> You do not have permission to view gift cards.</span></div>
      </>
    );
  }

  const cards: { key: string; label: string; status: ListQuery['status']; value?: number | null; hint?: string }[] = [
    { key: 'total', label: 'Total', status: '', value: stats?.total },
    { key: 'active', label: 'Active', status: 'ACTIVE', value: stats?.active, hint: stats?.expired ? `includes ${stats.expired} expired` : undefined },
    { key: 'redeemed', label: 'Redeemed', status: 'REDEEMED', value: stats?.redeemed },
    { key: 'disabled', label: 'Disabled', status: 'DISABLED', value: stats?.disabled },
    { key: 'expired', label: 'Expired', status: 'EXPIRED', value: stats?.expired, hint: stats && stats.expired === null ? 'too many to count' : undefined },
  ];
  const setStatus = (status: ListQuery['status']) => setQuery((prev) => (prev.status === status ? prev : { ...prev, status, page: 0 }));

  return (
    <>
      <div className="combo-page-head">
        <div>
          <h1 className="page-title">Gift cards</h1>
          <p className="page-sub" style={{ marginBottom: 0 }}>Issue, find and disable gift cards, and set what customers can buy.</p>
        </div>
        {canManage && (
          <div className="combo-page-actions">
            <button type="button" className="btn primary" onClick={() => setIssuing(true)}><Plus size={16} /> Issue Gift Card</button>
          </div>
        )}
      </div>

      {toast && <div className={`toast ${toast.type}`} role={toast.type === 'error' ? 'alert' : 'status'}>{toast.message}</div>}
      {!canManage && <div className="apo-readonly" role="note"><Eye size={13} /> View only: only ADMIN and SUPER_ADMIN can issue, disable or refund gift cards and change settings.</div>}

      {settings && settings.redeemEnabled !== true && (
        <p className="adm-gc-status is-problem" role="note">
          <TriangleAlert size={15} aria-hidden="true" />
          <span><b>Customers cannot use gift cards yet.</b> Issued cards are saved, but redeeming stays off until store credit is switched on. <Link href="/admin/rewards">Open Rewards settings</Link></span>
        </p>
      )}
      {settings && settings.purchaseEnabled !== true && (
        <p className="adm-gc-status" role="note">
          <AlertCircle size={15} aria-hidden="true" />
          <span>Gift cards are not on sale on the website.{tab !== 'settings' && <> <button type="button" onClick={() => setTab('settings')}>Open Settings</button></>}</span>
        </p>
      )}

      <div className="apo-tabs" role="tablist" aria-label="Gift card sections">
        <button type="button" role="tab" aria-selected={tab === 'cards'} className={tab === 'cards' ? 'is-active' : ''} onClick={() => setTab('cards')}>Gift cards</button>
        <button type="button" role="tab" aria-selected={tab === 'settings'} className={tab === 'settings' ? 'is-active' : ''} onClick={() => setTab('settings')}>Settings</button>
      </div>

      {tab === 'settings' ? (
        <div role="tabpanel">
          <GiftCardSettingsPanel token={token} canEdit={canManage} settings={settings} loading={settingsLoading} loadError={settingsError} onReload={loadSettings} onSaved={setSettings} onToast={showToast} onAuthError={authFailed} />
        </div>
      ) : (
        <div role="tabpanel">
          <div className="adm-gc-stats">
            {cards.map((c) => (
              <button key={c.key} type="button" className={`adm-gc-stat is-${c.key}${query.status === c.status ? ' is-selected' : ''}`} aria-pressed={query.status === c.status} onClick={() => setStatus(c.status)}>
                <span>{c.label}</span>
                {stats ? <b>{c.value === null || c.value === undefined ? '—' : c.value.toLocaleString('en-US')}</b> : statsError ? <b>—</b> : <i className="skeleton adm-gc-stat-skel" />}
                {c.hint && <small>{c.hint}</small>}
              </button>
            ))}
          </div>
          {statsError && (
            <div className="auth-error combo-page-error" role="alert">
              <span><AlertCircle size={14} /> The totals could not be loaded.</span>
              <button type="button" className="btn ghost small" onClick={() => void loadStats()}>Retry</button>
            </div>
          )}

          <div className="panel">
            <div className="panel-head">
              <h3>Gift cards{list ? ` (${list.totalElements})` : ''}</h3>
              <div className="panel-actions combo-filters adm-gc-filters">
                <div className="combo-search">
                  <Search size={14} aria-hidden="true" />
                  <input type="search" value={search} maxLength={254} onChange={(e) => setSearch(e.target.value)} placeholder="Email or last 4" aria-label="Search by recipient email or last 4 of the code" />
                </div>
                <select value={query.status} onChange={(e) => setStatus(e.target.value as ListQuery['status'])} aria-label="Filter by status">
                  <option value="">All statuses</option>
                  <option value="ACTIVE">Active</option>
                  <option value="REDEEMED">Redeemed</option>
                  <option value="DISABLED">Disabled</option>
                  <option value="EXPIRED">Expired</option>
                </select>
                <button type="button" className="btn ghost small" onClick={() => { void loadList(); void loadStats(); }} disabled={loading}><RefreshCw size={13} className={loading ? 'spin' : undefined} /> Refresh</button>
              </div>
            </div>
            {partialScan && <p className="combo-form-info adm-gc-inset"><AlertCircle size={13} /> Only the newest {EXPIRED_SCAN_LIMIT.toLocaleString('en-US')} active cards were checked for expiry. Search by email to narrow it down.</p>}
            {error ? (
              <div className="auth-error combo-page-error adm-gc-inset" role="alert">
                <span><AlertCircle size={14} /> {error}</span>
                <button type="button" className="btn ghost small" onClick={() => void loadList()}>Retry</button>
              </div>
            ) : (
              <GiftCardsTable
                rows={list?.content ?? []}
                loading={loading || !list}
                filtered={Boolean(query.q || query.status)}
                canManage={canManage}
                page={query.page}
                size={query.size}
                totalElements={list?.totalElements ?? 0}
                totalPages={list?.totalPages ?? 0}
                onPageChange={(page) => setQuery((prev) => ({ ...prev, page }))}
                onSizeChange={(size) => setQuery((prev) => ({ ...prev, size, page: 0 }))}
                onView={(card) => setDetailsId(card.giftCardId)}
                onDisable={(card) => setAction({ type: 'disable', card })}
                onRefund={(card) => setAction({ type: 'refund', card })}
              />
            )}
          </div>
        </div>
      )}

      {issuing && canManage && (
        <IssueGiftCardModal token={token} settings={settings} onClose={() => setIssuing(false)} onIssued={onIssued} onAuthError={authFailed} onUncertain={refreshAll} />
      )}
      {issued && <GiftCardCodeModal issued={issued.result} emailRequested={issued.emailRequested} viewableLater={isSuperAdmin} onClose={onCodeClosed} />}
      {detailsId && (
        <GiftCardDetails
          key={detailsId}
          giftCardId={detailsId}
          token={token}
          canManage={canManage}
          version={detailsVersion}
          canViewCode={isSuperAdmin}
          fullCode={isSuperAdmin ? sessionCodes.current.get(detailsId) ?? null : null}
          onToast={showToast}
          onClose={() => setDetailsId(null)}
          onDisable={(card) => setAction({ type: 'disable', card })}
          onRefund={(card) => setAction({ type: 'refund', card })}
          onAuthError={authFailed}
        />
      )}
      {action && canManage && (
        <GiftCardActionDialog
          action={action.type}
          card={action.card}
          token={token}
          onClose={() => setAction(null)}
          onDone={(type, message) => { setAction(null); showToast(type, message); refreshAll(); }}
          onStale={refreshAll}
          onAuthError={authFailed}
        />
      )}
    </>
  );
}
