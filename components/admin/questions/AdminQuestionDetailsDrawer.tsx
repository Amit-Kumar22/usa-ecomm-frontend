'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { AlertCircle, ExternalLink, MessageSquareReply, Pencil, RefreshCw, Trash2, X, XCircle } from 'lucide-react';
import { adminQuestionService } from '../../../services/admin/admin-question.service';
import { adminQuestionError, formatAdminQuestionDate, questionActions, statusClass } from '../../../lib/admin-questions';
import type { AdminQuestion } from '../../../types/admin-question.types';
import StaffName from '../StaffName';

interface AdminQuestionDetailsDrawerProps {
  questionId: string | null;
  token: string | null;
  /** Bumped by the page after a change, so the open question is read again. */
  refreshKey: number;
  onClose: () => void;
  onAnswer: (q: AdminQuestion) => void;
  onReject: (q: AdminQuestion) => void;
  onDelete: (q: AdminQuestion) => void;
}

function Value({ label, children, mono = false }: { label: string; children?: React.ReactNode; mono?: boolean }) {
  const empty = children === undefined || children === null || children === '';
  return (
    <div className="admin-review-detail-field">
      <span>{label}</span>
      <b className={mono ? 'mono' : undefined}>{empty ? '—' : children}</b>
    </div>
  );
}

export default function AdminQuestionDetailsDrawer({ questionId, token, refreshKey, onClose, onAnswer, onReject, onDelete }: AdminQuestionDetailsDrawerProps) {
  const [question, setQuestion] = useState<AdminQuestion | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (!questionId) { setQuestion(null); return; }
    setQuestion((prev) => (prev?.questionId === questionId ? prev : null));
  }, [questionId]);

  useEffect(() => {
    if (!questionId || !token) return;
    const controller = new AbortController();
    setLoading(true);
    setError('');
    adminQuestionService.getQuestion(questionId, token, controller.signal)
      .then((q) => { if (!controller.signal.aborted) setQuestion(q); })
      .catch((err) => { if (!controller.signal.aborted) setError(adminQuestionError(err, 'view this question')); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [questionId, token, refreshKey, reloadKey]);

  useEffect(() => {
    if (!questionId) return;
    const onKey = (e: KeyboardEvent) => {
      // Dialogs opened from the drawer handle Escape themselves.
      if (e.key === 'Escape' && !document.querySelector('.aq-modal-backdrop')) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [questionId, onClose]);

  if (!questionId) return null;
  const actions = question ? questionActions(question) : null;

  return (
    <div className="payment-drawer-backdrop admin-review-drawer-backdrop" onClick={onClose}>
      <aside className="payment-drawer admin-review-drawer aq-drawer" role="dialog" aria-modal="true" aria-label="Question details" onClick={(e) => e.stopPropagation()}>
        <header className="payment-drawer-head">
          <div>
            <span className="payment-drawer-eyebrow">Product Questions</span>
            <h2>Question details</h2>
            {question && <span className={`badge admin-review-status aq-status ${statusClass(question.status)}`}>{question.status}</span>}
          </div>
          <button type="button" className="payment-drawer-close" onClick={onClose} aria-label="Close question details"><X size={17} /></button>
        </header>

        <div className="payment-drawer-body admin-review-drawer-body">
          {loading && !question ? (
            <div className="admin-review-detail-state" aria-live="polite"><RefreshCw size={15} className="spin" /> Loading question…</div>
          ) : error && !question ? (
            <div className="admin-review-detail-state is-error" role="alert">
              <span>{error}</span>
              <button type="button" className="btn ghost small" onClick={() => setReloadKey((v) => v + 1)}>Retry</button>
            </div>
          ) : question ? (
            <>
              {error && <div className="shipping-inline-warning"><AlertCircle size={14} /> {error}</div>}
              <section className="admin-review-detail-section">
                <h3>Customer</h3>
                <div className="admin-review-detail-grid">
                  <Value label="Name">{question.authorName}</Value>
                  <Value label="Email">{question.authorEmail || (question.authorName ? 'Account deleted' : '')}</Value>
                </div>
              </section>
              <section className="admin-review-detail-section">
                <h3>Product</h3>
                <div className="admin-review-detail-grid">
                  <Value label="Name">
                    {question.productName && question.productSlug ? (
                      <Link href={`/products/${encodeURIComponent(question.productSlug)}#questions`} target="_blank" className="aq-link">
                        {question.productName} <ExternalLink size={11} />
                      </Link>
                    ) : question.productName}
                  </Value>
                  <Value label="Product ID" mono>{question.productId}</Value>
                </div>
              </section>
              <section className="admin-review-detail-section">
                <h3>Question</h3>
                <div className="admin-review-detail-grid">
                  <Value label="Asked">{formatAdminQuestionDate(question.askedAt)}</Value>
                  <Value label="Status"><span className={`badge admin-review-status aq-status ${statusClass(question.status)}`}>{question.status}</span></Value>
                </div>
                <p className="aq-detail-text">{question.question}</p>
              </section>
              {question.answer && (
                <section className="admin-review-detail-section">
                  <h3>Answer</h3>
                  <div className="admin-review-detail-grid">
                    <Value label="Answered">{formatAdminQuestionDate(question.answeredAt)}</Value>
                    <Value label="Answered by"><StaffName id={question.answeredBy} /></Value>
                  </div>
                  <p className="aq-detail-text is-answer">{question.answer}</p>
                </section>
              )}
              {question.rejectionReason && (
                <section className="admin-review-detail-section">
                  <h3>Rejection reason</h3>
                  <div className="admin-review-rejection-reason">{question.rejectionReason}</div>
                </section>
              )}
            </>
          ) : null}
        </div>

        <footer className="payment-drawer-foot aq-drawer-foot">
          <button type="button" className="btn ghost small" onClick={onClose}>Close</button>
          {question && actions && (
            <>
              {actions.canDelete && (
                <button type="button" className="btn ghost small aq-danger-text" onClick={() => onDelete(question)}><Trash2 size={13} /> Delete</button>
              )}
              {actions.canReject && (
                <button type="button" className="btn ghost small aq-danger-text" onClick={() => onReject(question)}><XCircle size={13} /> Reject</button>
              )}
              {(actions.canAnswer || actions.canEditAnswer) && (
                <button type="button" className="btn primary small" onClick={() => onAnswer(question)}>
                  {actions.canAnswer ? <><MessageSquareReply size={13} /> Answer</> : <><Pencil size={13} /> Edit Answer</>}
                </button>
              )}
            </>
          )}
        </footer>
      </aside>
    </div>
  );
}
