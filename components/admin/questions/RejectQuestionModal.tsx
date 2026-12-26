'use client';

import React, { useEffect, useRef, useState } from 'react';
import { AlertCircle, Loader2, X, XCircle } from 'lucide-react';
import { adminQuestionService } from '../../../services/admin/admin-question.service';
import { ADMIN_QUESTION_LIMITS, adminQuestionError, cleanText } from '../../../lib/admin-questions';
import type { AdminQuestion } from '../../../types/admin-question.types';

interface RejectQuestionModalProps {
  question: AdminQuestion | null;
  token: string | null;
  onClose: () => void;
  onRejected: (updated: AdminQuestion) => void;
}

export default function RejectQuestionModal({ question, token, onClose, onRejected }: RejectQuestionModalProps) {
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);

  useEffect(() => {
    if (!question) return;
    setReason('');
    setError('');
    setSaving(false);
    savingRef.current = false;
  }, [question]);

  useEffect(() => {
    if (!question) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && !savingRef.current) onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [question, onClose]);

  if (!question) return null;

  const cleaned = cleanText(reason);
  const wasAnswered = question.status === 'ANSWERED';

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (savingRef.current) return;
    if (!cleaned) { setError('Enter a reason. The customer will see it.'); return; }
    if (cleaned.length > ADMIN_QUESTION_LIMITS.reasonMax) { setError(`The reason must be ${ADMIN_QUESTION_LIMITS.reasonMax} characters or fewer.`); return; }
    if (!token) { setError('Please sign in again before rejecting.'); return; }
    savingRef.current = true;
    setSaving(true);
    setError('');
    try {
      const updated = await adminQuestionService.reject(question.questionId, { reason: cleaned }, token);
      onRejected(updated);
    } catch (err) {
      setError(adminQuestionError(err, 'reject this question'));
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  return (
    <div className="modal-backdrop admin-review-modal-backdrop aq-modal-backdrop" onClick={() => !saving && onClose()}>
      <form className="modal admin-review-reject-modal aq-modal" role="dialog" aria-modal="true" aria-labelledby="aq-reject-title" onSubmit={(e) => void submit(e)} onClick={(e) => e.stopPropagation()}>
        <header className="admin-review-modal-head">
          <div>
            <span className="admin-review-modal-icon is-danger"><XCircle size={17} /></span>
            <h2 id="aq-reject-title">{wasAnswered ? 'Hide answered question' : 'Reject question'}</h2>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} disabled={saving} aria-label="Close dialog"><X size={15} /></button>
        </header>
        <div className="aq-quote">
          <small>{question.authorName || 'Customer'} asked about {question.productName || 'a product'}</small>
          <p>{question.question}</p>
        </div>
        <p className="aq-modal-note">
          {wasAnswered ? 'The question and its answer will be removed from the product page. ' : 'The question will not be published. '}
          The customer will see your reason.
        </p>
        <label className="field admin-review-reason-field">
          <span>Reason shown to customer <b>*</b></span>
          <textarea
            value={reason}
            onChange={(e) => { setReason(e.target.value); setError(''); }}
            maxLength={ADMIN_QUESTION_LIMITS.reasonMax + 50}
            rows={3}
            placeholder="Please contact support for order questions."
            autoFocus
            disabled={saving}
          />
          <small className={cleaned.length > ADMIN_QUESTION_LIMITS.reasonMax ? 'aq-over' : undefined}>{cleaned.length}/{ADMIN_QUESTION_LIMITS.reasonMax}</small>
        </label>
        {error && <div className="auth-error admin-review-modal-error" role="alert"><AlertCircle size={14} /> {error}</div>}
        <div className="admin-review-modal-actions">
          <button type="button" className="btn ghost small" onClick={onClose} disabled={saving}>Cancel</button>
          <button type="submit" className="btn primary small admin-review-danger-button" disabled={saving || !cleaned}>
            {saving ? <><Loader2 size={14} className="spin" /> Saving…</> : 'Submit Rejection'}
          </button>
        </div>
      </form>
    </div>
  );
}
