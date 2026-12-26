'use client';

import React, { useEffect } from 'react';
import { AlertCircle, Loader2 } from 'lucide-react';
import type { AdminQuestion } from '../../../types/admin-question.types';

interface DeleteQuestionDialogProps {
  question: AdminQuestion | null;
  deleting: boolean;
  error: string;
  onCancel: () => void;
  onConfirm: () => void;
}

export default function DeleteQuestionDialog({ question, deleting, error, onCancel, onConfirm }: DeleteQuestionDialogProps) {
  useEffect(() => {
    if (!question) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && !deleting) onCancel(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [question, deleting, onCancel]);

  if (!question) return null;
  return (
    <div className="modal-backdrop admin-review-modal-backdrop aq-modal-backdrop" onClick={() => !deleting && onCancel()}>
      <div className="confirm-box aq-confirm" role="alertdialog" aria-modal="true" aria-labelledby="aq-delete-title" onClick={(e) => e.stopPropagation()}>
        <h3 id="aq-delete-title">Delete this question permanently?</h3>
        <div className="aq-quote"><p>{question.question}</p></div>
        <p className="muted aq-modal-note">
          This permanently deletes the question{question.answer ? ' and its answer' : ''}. It can’t be undone.
        </p>
        {error && <div className="auth-error admin-review-modal-error" role="alert"><AlertCircle size={14} /> {error}</div>}
        <div className="btn-row">
          <button data-modal-close type="button" className="btn ghost small" onClick={onCancel} disabled={deleting}>Cancel</button>
          <button type="button" className="btn small admin-review-danger-button aq-delete-button" onClick={onConfirm} disabled={deleting}>
            {deleting ? <><Loader2 size={14} className="spin" /> Deleting…</> : 'Delete permanently'}
          </button>
        </div>
      </div>
    </div>
  );
}
