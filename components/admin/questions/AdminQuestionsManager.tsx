'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, RefreshCw, Search, X } from 'lucide-react';
import { useAuth } from '../../../context/AuthContext';
import { errorStatus } from '../../../lib/issues';
import { adminQuestionService } from '../../../services/admin/admin-question.service';
import { QUESTION_STATUS_FILTERS, adminQuestionError } from '../../../lib/admin-questions';
import type { AdminQuestion, AdminQuestionPage, AdminQuestionQuery } from '../../../types/admin-question.types';
import type { QuestionStatus } from '../../../types/question.types';
import AdminQuestionsTable from './AdminQuestionsTable';
import AdminQuestionDetailsDrawer from './AdminQuestionDetailsDrawer';
import AnswerQuestionModal from './AnswerQuestionModal';
import RejectQuestionModal from './RejectQuestionModal';
import DeleteQuestionDialog from './DeleteQuestionDialog';
import QuestionProductFilter, { type SelectedProduct } from './QuestionProductFilter';

const DEFAULT_SIZE = 20;
type StatusFilter = QuestionStatus | '';
type Counts = { total: number | null; PENDING: number | null; ANSWERED: number | null; REJECTED: number | null };
const EMPTY_COUNTS: Counts = { total: null, PENDING: null, ANSWERED: null, REJECTED: null };

export default function AdminQuestionsManager() {
  const { accessToken, isAdmin, logout } = useAuth();
  const [status, setStatus] = useState<StatusFilter>('');
  const [product, setProduct] = useState<SelectedProduct | null>(null);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(0);
  const [size, setSize] = useState(DEFAULT_SIZE);
  const [refreshKey, setRefreshKey] = useState(0);
  const [data, setData] = useState<AdminQuestionPage | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [counts, setCounts] = useState<Counts>(EMPTY_COUNTS);

  const [detailsId, setDetailsId] = useState<string | null>(null);
  const [answerTarget, setAnswerTarget] = useState<AdminQuestion | null>(null);
  const [rejectTarget, setRejectTarget] = useState<AdminQuestion | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<AdminQuestion | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  const [toast, setToast] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const showToast = useCallback((type: 'success' | 'error', message: string) => {
    if (toastTimer.current) clearTimeout(toastTimer.current);
    setToast({ type, message });
    toastTimer.current = setTimeout(() => { setToast(null); toastTimer.current = null; }, 4500);
  }, []);
  useEffect(() => () => { if (toastTimer.current) clearTimeout(toastTimer.current); }, []);

  const productId = product?.id ?? '';

  // The list, in the server's order (PENDING oldest first, others newest first).
  useEffect(() => {
    if (!accessToken) {
      setLoading(false);
      setError('Please sign in to manage product questions.');
      return;
    }
    const controller = new AbortController();
    const params: AdminQuestionQuery = { status, productId, page, size };
    setLoading(true);
    setError('');
    adminQuestionService.getQuestions(params, accessToken, controller.signal)
      .then((res) => {
        if (controller.signal.aborted) return;
        setData({
          content: Array.isArray(res?.content) ? res.content : [],
          page: res?.page ?? page,
          size: res?.size ?? size,
          totalElements: res?.totalElements ?? 0,
          totalPages: res?.totalPages ?? 0,
        });
      })
      .catch((err) => {
        if (controller.signal.aborted) return;
        if (errorStatus(err) === 401) logout();
        setError(adminQuestionError(err, 'load product questions'));
      })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [accessToken, status, productId, page, size, refreshKey, logout]);

  // Summary counts come from each status's own totalElements (size=1), never from the current page.
  useEffect(() => {
    if (!accessToken) return;
    const controller = new AbortController();
    const count = (s: StatusFilter) => adminQuestionService
      .getQuestions({ status: s, productId, page: 0, size: 1 }, accessToken, controller.signal)
      .then((r) => (typeof r?.totalElements === 'number' ? r.totalElements : null))
      .catch(() => null);
    Promise.all([count(''), count('PENDING'), count('ANSWERED'), count('REJECTED')]).then(([total, p, a, r]) => {
      if (!controller.signal.aborted) setCounts({ total, PENDING: p, ANSWERED: a, REJECTED: r });
    });
    return () => controller.abort();
  }, [accessToken, productId, refreshKey]);

  // Step back when a page empties (e.g. after deleting its last question).
  useEffect(() => {
    if (loading || !data) return;
    if (data.totalPages === 0 && page !== 0) setPage(0);
    else if (data.totalPages > 0 && page >= data.totalPages) setPage(data.totalPages - 1);
  }, [loading, data, page]);

  const refresh = () => setRefreshKey((k) => k + 1);

  const rows = useMemo(() => {
    const list = data?.content ?? [];
    const q = search.trim().toLocaleLowerCase();
    if (!q) return list;
    return list.filter((item) => [item.authorName, item.authorEmail, item.productName, item.question, item.answer]
      .some((v) => v?.toLocaleLowerCase().includes(q)));
  }, [data?.content, search]);

  const changed = useCallback((message: string) => {
    showToast('success', message);
    refresh();
  }, [showToast]);

  const confirmDelete = async () => {
    if (!deleteTarget || !accessToken || deleting) return;
    setDeleting(true);
    setDeleteError('');
    try {
      await adminQuestionService.remove(deleteTarget.questionId, accessToken);
      if (detailsId === deleteTarget.questionId) setDetailsId(null);
      setDeleteTarget(null);
      changed('Question deleted permanently.');
    } catch (err) {
      if (errorStatus(err) === 404) {
        if (detailsId === deleteTarget.questionId) setDetailsId(null);
        setDeleteTarget(null);
        showToast('error', adminQuestionError(err, 'delete this question'));
        refresh();
      } else {
        setDeleteError(adminQuestionError(err, 'delete this question'));
      }
    } finally {
      setDeleting(false);
    }
  };

  const filtered = Boolean(status || productId);
  const cards: Array<{ key: keyof Counts; label: string; tone: string; filter: StatusFilter }> = [
    { key: 'total', label: 'Total Questions', tone: '', filter: '' },
    { key: 'PENDING', label: 'Pending', tone: 'saffron', filter: 'PENDING' },
    { key: 'ANSWERED', label: 'Answered', tone: 'green', filter: 'ANSWERED' },
    { key: 'REJECTED', label: 'Rejected', tone: 'red', filter: 'REJECTED' },
  ];

  return (
    <>
      <div className="issues-page-head aq-page-head">
        <div>
          <h1 className="page-title">Product Questions</h1>
          <p className="page-sub" style={{ marginBottom: 0 }}>Answer, edit, reject or delete customer questions from product pages.</p>
        </div>
        <button type="button" className="btn ghost small" onClick={refresh} disabled={loading}>
          <RefreshCw size={13} className={loading ? 'spin' : undefined} /> Refresh
        </button>
      </div>

      <div className="kpi-grid aq-kpis">
        {cards.map((c) => (
          <button
            type="button"
            key={c.key}
            className={`kpi-card aq-kpi${status === c.filter ? ' is-active' : ''}`}
            onClick={() => { setStatus(c.filter); setPage(0); }}
            title={`Show ${c.label.toLowerCase()}`}
          >
            <div className="kpi-label">{c.label}{product ? ' · this product' : ''}</div>
            <div className={`kpi-value ${c.tone}`}>{counts[c.key] ?? '—'}</div>
          </button>
        ))}
      </div>

      {error && (
        <div className="auth-error admin-reviews-error aq-error" role="alert">
          <AlertCircle size={15} />
          <span>{error}</span>
          <button type="button" className="btn ghost small" onClick={refresh}><RefreshCw size={13} /> Retry</button>
        </div>
      )}

      <div className="panel aq-panel">
        <div className="aq-filters">
          <label className="aq-filter">
            <span>Status</span>
            <select value={status} onChange={(e) => { setStatus(e.target.value as StatusFilter); setPage(0); }}>
              {QUESTION_STATUS_FILTERS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
          </label>
          {/* It searches the admin catalog, which SUPPORT cannot read. */}
          {isAdmin && (
            <div className="aq-filter">
              <span>Product</span>
              <QuestionProductFilter token={accessToken} value={product} onChange={(p) => { setProduct(p); setPage(0); }} />
            </div>
          )}
          <label className="aq-filter aq-filter-search">
            <span>Search this page</span>
            <div className="aq-search">
              <Search size={14} />
              <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Customer, email, product or question" />
            </div>
          </label>
          {(filtered || search) && (
            <button type="button" className="btn ghost small aq-clear" onClick={() => { setStatus(''); setProduct(null); setSearch(''); setPage(0); }}>
              <X size={13} /> Clear
            </button>
          )}
        </div>
        <p className="aq-note">
          {status === 'PENDING' ? 'Pending questions are listed oldest first.' : status ? 'Listed newest first.' : 'Pending questions are listed oldest first, others newest first.'}
          {' '}Search only filters the questions on the current page.
        </p>

        <AdminQuestionsTable
          questions={rows}
          loading={loading}
          page={data?.page ?? page}
          size={data?.size ?? size}
          totalElements={data?.totalElements ?? 0}
          totalPages={data?.totalPages ?? 0}
          searching={Boolean(search.trim())}
          filtered={filtered}
          onPageChange={setPage}
          onSizeChange={(v) => { setSize(v); setPage(0); }}
          onView={(q) => setDetailsId(q.questionId)}
          onAnswer={setAnswerTarget}
          onReject={setRejectTarget}
          onDelete={(q) => { setDeleteError(''); setDeleteTarget(q); }}
        />
      </div>

      <AdminQuestionDetailsDrawer
        questionId={detailsId}
        token={accessToken}
        refreshKey={refreshKey}
        onClose={() => setDetailsId(null)}
        onAnswer={setAnswerTarget}
        onReject={setRejectTarget}
        onDelete={(q) => { setDeleteError(''); setDeleteTarget(q); }}
      />

      <AnswerQuestionModal
        question={answerTarget}
        token={accessToken}
        onClose={() => setAnswerTarget(null)}
        onSaved={(updated, wasEdit) => {
          setAnswerTarget(null);
          changed(wasEdit ? 'Answer updated.' : `Answer published. Status is now ${updated.status}.`);
        }}
      />
      <RejectQuestionModal
        question={rejectTarget}
        token={accessToken}
        onClose={() => setRejectTarget(null)}
        onRejected={(updated) => {
          setRejectTarget(null);
          changed(`Question rejected. Status is now ${updated.status}.`);
        }}
      />
      <DeleteQuestionDialog
        question={deleteTarget}
        deleting={deleting}
        error={deleteError}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => void confirmDelete()}
      />

      {toast && (
        <div className={`toast ${toast.type} admin-review-toast`} role="status">
          {toast.type === 'success'
            ? <CheckCircle2 size={15} style={{ verticalAlign: '-3px', marginRight: 6 }} />
            : <AlertCircle size={15} style={{ verticalAlign: '-3px', marginRight: 6 }} />}
          {toast.message}
        </div>
      )}
    </>
  );
}
