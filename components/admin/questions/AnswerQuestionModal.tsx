'use client';

import React, { useEffect, useRef, useState } from 'react';
import { AlertCircle, Loader2, MessageSquareReply, X } from 'lucide-react';
import { adminQuestionService } from '../../../services/admin/admin-question.service';
import { ADMIN_QUESTION_LIMITS, adminQuestionError, cleanText } from '../../../lib/admin-questions';
import type { AdminQuestion } from '../../../types/admin-question.types';

interface AnswerQuestionModalProps {
  question: AdminQuestion | null;
  token: string | null;
  onClose: () => void;
  onSaved: (updated: AdminQuestion, wasEdit: boolean) => void;
}

/** Answer a PENDING question or edit an ANSWERED one (same POST endpoint). */
export default function AnswerQuestionModal({ question, token, onClose, onSaved }: AnswerQuestionModalProps) {
  const [answer, setAnswer] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);
  const isEdit = question?.status === 'ANSWERED';

  useEffect(() => {
    if (!question) return;
    setAnswer(question.answer || '');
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

  const cleaned = cleanText(answer);
  const unchanged = isEdit && cleaned === cleanText(question.answer || '');

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (savingRef.current) return;
    if (!cleaned) { setError('Enter an answer.'); return; }
    if (cleaned.length > ADMIN_QUESTION_LIMITS.answerMax) { setError(`The answer must be ${ADMIN_QUESTION_LIMITS.answerMax} characters or fewer.`); return; }
    if (!token) { setError('Please sign in again before answering.'); return; }
    savingRef.current = true;
    setSaving(true);
    setError('');
    try {
      const updated = await adminQuestionService.answer(question.questionId, { answer: cleaned }, token);
      onSaved(updated, isEdit);
    } catch (err) {
      setError(adminQuestionError(err, isEdit ? 'edit this answer' : 'answer this question'));
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  return (
    <div className="modal-backdrop admin-review-modal-backdrop aq-modal-backdrop" onClick={() => !saving && onClose()}>
      <form className="modal admin-review-reject-modal aq-modal" role="dialog" aria-modal="true" aria-labelledby="aq-answer-title" onSubmit={(e) => void submit(e)} onClick={(e) => e.stopPropagation()}>
        <header className="admin-review-modal-head">
          <div>
            <span className="admin-review-modal-icon"><MessageSquareReply size={17} /></span>
            <h2 id="aq-answer-title">{isEdit ? 'Edit answer' : 'Answer question'}</h2>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} disabled={saving} aria-label="Close dialog"><X size={15} /></button>
        </header>
        <div className="aq-quote">
          <small>{question.authorName || 'Customer'} asked about {question.productName || 'a product'}</small>
          <p>{question.question}</p>
        </div>
        <label className="field admin-review-reason-field">
          <span>Answer (shown publicly on the product page) <b>*</b></span>
          <textarea
            value={answer}
            onChange={(e) => { setAnswer(e.target.value); setError(''); }}
            maxLength={ADMIN_QUESTION_LIMITS.answerMax + 100}
            rows={5}
            placeholder="Jaggery only, no refined sugar."
            autoFocus
            disabled={saving}
          />
          <small className={cleaned.length > ADMIN_QUESTION_LIMITS.answerMax ? 'aq-over' : undefined}>
            {cleaned.length}/{ADMIN_QUESTION_LIMITS.answerMax}
            {!isEdit && ' · The customer is notified when it is first answered.'}
          </small>
        </label>
        {error && <div className="auth-error admin-review-modal-error" role="alert"><AlertCircle size={14} /> {error}</div>}
        <div className="admin-review-modal-actions">
          <button type="button" className="btn ghost small" onClick={onClose} disabled={saving}>Cancel</button>
          <button type="submit" className="btn primary small" disabled={saving || !cleaned || unchanged}>
            {saving ? <><Loader2 size={14} className="spin" /> Saving…</> : isEdit ? 'Save Answer' : 'Submit Answer'}
          </button>
        </div>
      </form>
    </div>
  );
}
