'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { AlertCircle, CheckCircle2, X } from 'lucide-react';
import { useAuth } from '../../../context/AuthContext';
import { rewardsService } from '../../../services/rewards.service';
import { publishRewardsAvailability } from '../../../hooks/use-rewards-availability';
import { historyKinds, referralShown, rewardsLoadErrorMessage, rewardsPageShown } from '../../../lib/rewards';
import { errorStatus } from '../../../lib/issues';
import { RewardsBalanceCards, RewardsRules } from '../../../components/rewards/RewardsBalanceCards';
import ReferralSection from '../../../components/rewards/ReferralSection';
import RewardsHistory, { type HistoryFilter } from '../../../components/rewards/RewardsHistory';
import type { MyRewards, RewardTransactionPage } from '../../../types/rewards.types';

const PAGE_SIZE = 20;

interface Toast { type: 'success' | 'error'; message: string }

export default function MyRewardsPage() {
  const router = useRouter();
  const { accessToken, user, logout } = useAuth();

  const [rewards, setRewards] = useState<MyRewards | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const rewardsSeq = useRef(0);

  const [filter, setFilter] = useState<HistoryFilter>('');
  const [page, setPage] = useState(0);
  const [history, setHistory] = useState<RewardTransactionPage | null>(null);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState('');
  const historySeq = useRef(0);

  const [toast, setToast] = useState<Toast | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const showToast = useCallback((type: Toast['type'], message: string) => {
    setToast({ type, message });
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 4500);
  }, []);
  useEffect(() => () => { if (toastTimer.current) clearTimeout(toastTimer.current); }, []);

  // The API client has already tried a token refresh; a 401 here means the session is over.
  const onUnauthorized = useCallback(() => { logout(); }, [logout]);

  const applyRewards = useCallback((next: MyRewards) => {
    setRewards(next);
    publishRewardsAvailability(user?.id, accessToken, next);
  }, [accessToken, user?.id]);

  const loadRewards = useCallback(async (quiet = false) => {
    if (!accessToken) return;
    const seq = ++rewardsSeq.current;
    if (!quiet) { setLoading(true); setError(''); }
    try {
      const result = await rewardsService.getMyRewards(accessToken);
      if (seq !== rewardsSeq.current) return;
      applyRewards(result);
      setError('');
    } catch (err) {
      if (seq !== rewardsSeq.current) return;
      if (errorStatus(err) === 401) { onUnauthorized(); return; }
      if (!quiet) setError(rewardsLoadErrorMessage(err, 'rewards'));
    } finally {
      if (seq === rewardsSeq.current) setLoading(false);
    }
  }, [accessToken, applyRewards, onUnauthorized]);

  useEffect(() => {
    void loadRewards();
    return () => { rewardsSeq.current += 1; };
  }, [loadRewards]);

  const shown = rewardsPageShown(rewards);
  // Both features off: the page does not exist for the customer.
  useEffect(() => {
    if (rewards && !shown) router.replace('/account');
  }, [rewards, shown, router]);

  const kinds = historyKinds(rewards);
  const kindsKey = kinds.join(',');
  // One kind switched on: history shows only that kind; otherwise the chosen filter (empty = all).
  const kind: HistoryFilter = kinds.length > 1 ? filter : (kinds[0] ?? '');

  const loadHistory = useCallback(async () => {
    if (!accessToken || !kindsKey) return;
    const seq = ++historySeq.current;
    setHistoryLoading(true);
    setHistoryError('');
    try {
      const result = await rewardsService.getMyRewardsHistory({ kind: kind || undefined, page, size: PAGE_SIZE }, accessToken);
      if (seq !== historySeq.current) return;
      const pages = result?.totalPages ?? 0;
      // A page that no longer exists (fewer entries now): step back to the last one.
      if (page > 0 && page >= pages) { setPage(Math.max(0, pages - 1)); return; }
      setHistory(result);
    } catch (err) {
      if (seq !== historySeq.current) return;
      if (errorStatus(err) === 401) { onUnauthorized(); return; }
      setHistoryError(rewardsLoadErrorMessage(err, 'history'));
    } finally {
      if (seq === historySeq.current) setHistoryLoading(false);
    }
  }, [accessToken, kind, kindsKey, onUnauthorized, page]);

  useEffect(() => {
    void loadHistory();
    return () => { historySeq.current += 1; };
  }, [loadHistory]);

  const changeFilter = (next: HistoryFilter) => {
    if (next === filter) return;
    setFilter(next);
    setPage(0);
    setHistory(null);
  };

  const changePage = (next: number) => {
    const last = Math.max(0, (history?.totalPages ?? 1) - 1);
    setPage(Math.min(last, Math.max(0, next)));
  };

  const applyReferral = useCallback(async (code: string) => {
    const result = await rewardsService.applyReferralCode({ code }, accessToken);
    if (result) applyRewards(result);
    showToast('success', 'Referral code applied. You and your friend will get your points once your first qualifying order is delivered.');
    // Re-read so the page shows exactly what the backend now holds.
    void loadRewards(true);
  }, [accessToken, applyRewards, loadRewards, showToast]);

  if (rewards && !shown) return null;

  return (
    <section className="account-card rw-page" aria-labelledby="rw-page-title">
      <header className="rw-page-head">
        <h1 id="rw-page-title">My Rewards</h1>
        <p className="rw-muted">Your points, store credit and referrals.</p>
      </header>

      {toast && (
        <div className={`review-toast is-${toast.type}`} role={toast.type === 'error' ? 'alert' : 'status'}>
          {toast.type === 'success' ? <CheckCircle2 size={15} /> : <AlertCircle size={15} />}
          <span>{toast.message}</span>
          <button type="button" aria-label="Dismiss notification" onClick={() => setToast(null)}><X size={14} /></button>
        </div>
      )}

      {error && !rewards && (
        <div className="auth-error orders-error" role="alert">
          <span>{error}</span>
          <button className="btn ghost" type="button" onClick={() => void loadRewards()} disabled={loading}>Try again</button>
        </div>
      )}

      {loading && !rewards ? (
        <div className="rw-skeleton" aria-label="Loading your rewards">
          <span /><span /><span className="is-wide" />
        </div>
      ) : rewards && shown ? (
        <>
          <RewardsBalanceCards rewards={rewards} />
          <RewardsRules rewards={rewards} />
          {referralShown(rewards) && (
            <ReferralSection rewards={rewards} onApply={applyReferral} onToast={showToast} onUnauthorized={onUnauthorized} />
          )}
          <RewardsHistory
            kinds={kinds}
            filter={kinds.length > 1 ? filter : (kinds[0] ?? '')}
            onFilter={changeFilter}
            data={history}
            page={page}
            onPage={changePage}
            loading={historyLoading}
            error={historyError}
            onRetry={() => void loadHistory()}
          />
        </>
      ) : null}
    </section>
  );
}
