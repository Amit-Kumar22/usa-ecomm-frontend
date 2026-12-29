'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { AlertCircle, CheckCircle2, ChevronLeft, ChevronRight, LoaderCircle, RefreshCw, Trash2, X } from 'lucide-react';
import { useAuth } from '../../../context/AuthContext';
import { questionService } from '../../../services/question.service';
import { formatQuestionDate, myQuestionsErrorMessage, questionStatusInfo } from '../../../lib/questions';
import { useBodyScrollLock } from '../../../hooks/use-body-scroll-lock';
import type { MyQuestion, QuestionPage } from '../../../types/question.types';
import './questions.css';

const PAGE_SIZE = 20;

type Toast = { type: 'success' | 'error'; message: string };

export default function MyQuestionsPage() {
  const { accessToken } = useAuth();
  const [page, setPage] = useState(0);
  const [data, setData] = useState<QuestionPage<MyQuestion> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);
  const [toast, setToast] = useState<Toast | null>(null);
  const [pendingDelete, setPendingDelete] = useState<MyQuestion | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useBodyScrollLock(Boolean(pendingDelete));

  const showToast = useCallback((next: Toast) => {
    setToast(next);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 5000);
  }, []);
  useEffect(() => () => { if (toastTimer.current) clearTimeout(toastTimer.current); }, []);

  useEffect(() => {
    if (!accessToken) return;
    const controller = new AbortController();
    setLoading(true);
    setError('');
    questionService
      .getMyQuestions(page, PAGE_SIZE, accessToken, controller.signal)
      .then((res) => {
        if (controller.signal.aborted) return;
        const content = Array.isArray(res?.content) ? res.content : [];
        const totalPages = res?.totalPages ?? 0;
        // A page emptied by a delete (or out of range) steps back to the last real page.
        if (content.length === 0 && page > 0) {
          setPage(Math.max(0, Math.min(page - 1, totalPages - 1)));
          return;
        }
        setData({ content, page: res?.page ?? page, size: res?.size ?? PAGE_SIZE, totalElements: res?.totalElements ?? content.length, totalPages });
      })
      .catch((err: unknown) => {
        if (!controller.signal.aborted) setError(myQuestionsErrorMessage(err, 'Couldn’t load your questions.'));
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [accessToken, page, reloadKey]);

  const handleDelete = async () => {
    if (!pendingDelete || !accessToken || deleting) return;
    setDeleting(true);
    setDeleteError('');
    try {
      await questionService.deleteMyQuestion(pendingDelete.questionId, accessToken);
      setPendingDelete(null);
      showToast({ type: 'success', message: 'Your question was deleted.' });
      // Removed from the list only now, by re-reading the current page from the server.
      setReloadKey((v) => v + 1);
    } catch (err) {
      const status = (err as { status?: number } | null)?.status;
      if (status === 404) {
        setPendingDelete(null);
        showToast({ type: 'error', message: myQuestionsErrorMessage(err, '') });
        setReloadKey((v) => v + 1);
      } else {
        setDeleteError(myQuestionsErrorMessage(err, 'Couldn’t delete your question. Please try again.'));
      }
    } finally {
      setDeleting(false);
    }
  };

  const questions = data?.content ?? [];
  const totalPages = data?.totalPages ?? 0;

  return (
    <section className="account-card reviews-page questions-page">
      <header className="reviews-page-heading">
        <div>
          <p className="orders-eyebrow">Your account</p>
          <h1>My Questions</h1>
          <p className="muted">Questions you asked about products, and the store’s answers.</p>
        </div>
        <button className="btn outline small" type="button" onClick={() => setReloadKey((v) => v + 1)} disabled={loading}>
          <RefreshCw size={14} className={loading ? 'orders-spinning' : ''} /> Refresh
        </button>
      </header>

      {toast && (
        <div className={`review-toast is-${toast.type}`} role={toast.type === 'error' ? 'alert' : 'status'}>
          {toast.type === 'success' ? <CheckCircle2 size={15} /> : <AlertCircle size={15} />}
          <span>{toast.message}</span>
          <button type="button" aria-label="Dismiss notification" onClick={() => setToast(null)}><X size={14} /></button>
        </div>
      )}

      {error ? (
        <div className="review-section-error" role="alert">
          <span>{error}</span>
          <button type="button" className="btn outline small" onClick={() => setReloadKey((v) => v + 1)}>Try again</button>
        </div>
      ) : loading && !data ? (
        <div className="review-section-state" aria-live="polite">
          <LoaderCircle size={15} className="orders-spinning" /> Loading your questions…
        </div>
      ) : questions.length === 0 ? (
        <div className="review-section-empty my-questions-empty">
          <p>You haven&apos;t asked any questions yet.</p>
          <Link className="btn primary small" href="/shop">Continue shopping</Link>
        </div>
      ) : (
        <>
          <div className={`my-question-list${loading ? ' is-refreshing' : ''}`}>
            {questions.map((q) => {
              const status = questionStatusInfo(q.status);
              const asked = formatQuestionDate(q.askedAt);
              const answered = formatQuestionDate(q.answeredAt);
              return (
                <article className="my-question-card" key={q.questionId}>
                  <header className="my-question-head">
                    <div className="my-question-product">
                      {q.productSlug ? (
                        <Link href={`/products/${encodeURIComponent(q.productSlug)}#questions`}>{q.productName || 'View product'}</Link>
                      ) : (
                        <span>{q.productName || 'Product'}</span>
                      )}
                    </div>
                    <span className={`badge ${status.tone}`}>{status.label}</span>
                  </header>

                  <div className="question-row">
                    <span className="question-tag is-q" aria-hidden="true">Q</span>
                    <p className="question-text">{q.question}</p>
                  </div>

                  {q.answer ? (
                    <div className="question-row is-answer">
                      <span className="question-tag is-a" aria-hidden="true">A</span>
                      <div className="question-body">
                        <p className="question-answer">{q.answer}</p>
                        {answered && <p className="question-meta">Answered {answered}</p>}
                      </div>
                    </div>
                  ) : q.status === 'PENDING' ? (
                    <p className="my-question-note">The store hasn’t answered yet. You’ll be notified when it does.</p>
                  ) : null}

                  {q.status === 'REJECTED' && (
                    <p className="my-question-note is-rejected">
                      Not published{q.rejectionReason ? `: ${q.rejectionReason}` : '.'}
                    </p>
                  )}

                  <footer className="my-question-foot">
                    <span>{asked && `Asked ${asked}`}</span>
                    <button type="button" className="my-question-delete" aria-label={`Delete question: ${q.question}`} onClick={() => { setDeleteError(''); setPendingDelete(q); }}>
                      <Trash2 size={15} aria-hidden="true" /> Delete
                    </button>
                  </footer>
                </article>
              );
            })}
          </div>
          {totalPages > 1 && (
            <div className="review-pagination">
              <button className="btn outline small" type="button" onClick={() => setPage((v) => Math.max(0, v - 1))} disabled={page <= 0 || loading}>
                <ChevronLeft size={14} /> Previous
              </button>
              <span>Page {page + 1} of {totalPages}</span>
              <button className="btn outline small" type="button" onClick={() => setPage((v) => Math.min(totalPages - 1, v + 1))} disabled={page + 1 >= totalPages || loading}>
                Next <ChevronRight size={14} />
              </button>
            </div>
          )}
        </>
      )}

      {pendingDelete && (
        <div className="review-modal-backdrop" role="presentation" onClick={() => !deleting && setPendingDelete(null)}>
          <section className="review-delete-modal" role="dialog" aria-modal="true" aria-labelledby="question-delete-title" onClick={(e) => e.stopPropagation()}>
            <header>
              <span><Trash2 size={18} /></span>
              <button type="button" aria-label="Close dialog" onClick={() => setPendingDelete(null)} disabled={deleting}><X size={16} /></button>
            </header>
            <h2 id="question-delete-title">Delete this question?</h2>
            <p className="question-delete-quote">“{pendingDelete.question}”</p>
            <p>{pendingDelete.status === 'ANSWERED' ? 'It and its answer will be removed from the product page. ' : ''}This can’t be undone.</p>
            {deleteError && <div className="review-toast is-error question-ask-error" role="alert"><span>{deleteError}</span></div>}
            <div className="review-delete-actions">
              <button className="btn outline" type="button" onClick={() => setPendingDelete(null)} disabled={deleting}>Keep question</button>
              <button className="btn primary is-danger" type="button" onClick={() => void handleDelete()} disabled={deleting}>
                {deleting ? <><LoaderCircle size={14} className="orders-spinning" /> Deleting…</> : 'Delete question'}
              </button>
            </div>
          </section>
        </div>
      )}
    </section>
  );
}
