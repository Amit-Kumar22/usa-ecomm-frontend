'use client';

import React, { useEffect, useId, useRef, useState } from 'react';
import { LoaderCircle, MessageCircleQuestion, X } from 'lucide-react';
import { questionService } from '../../services/question.service';
import { QUESTION_LIMITS, askQuestionErrorMessage, normalizeQuestion, validateQuestion } from '../../lib/questions';
import { useRateLimitCountdown } from '../../hooks/use-rate-limit-countdown';
import { useBodyScrollLock } from '../../hooks/use-body-scroll-lock';
import RateLimitNotice from '../common/RateLimitNotice';
import type { MyQuestion } from '../../types/question.types';

interface AskQuestionModalProps {
  open: boolean;
  productId: string;
  productName: string;
  token: string | null;
  onClose: () => void;
  onSubmitted: (question: MyQuestion) => void;
}

export default function AskQuestionModal({ open, productId, productName, token, onClose, onSubmitted }: AskQuestionModalProps) {
  const [text, setText] = useState('');
  const [touched, setTouched] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const submittingRef = useRef(false);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const fieldId = useId();
  const limit = useRateLimitCountdown(productId, {
    limitedMessage: (seconds) => `Too many questions in a short time. Please try again in ${seconds} seconds.`,
  });
  useBodyScrollLock(open);

  useEffect(() => {
    if (!open) return;
    setError('');
    setTouched(false);
    const t = window.setTimeout(() => textareaRef.current?.focus(), 30);
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !submittingRef.current) onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => {
      window.clearTimeout(t);
      document.removeEventListener('keydown', onKey);
    };
  }, [open, onClose]);

  if (!open) return null;

  const normalized = normalizeQuestion(text);
  const validation = validateQuestion(text);
  const remaining = QUESTION_LIMITS.max - normalized.length;

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setTouched(true);
    if (validation || submittingRef.current || limit.active) return;
    if (!token) {
      setError('Please sign in to ask a question.');
      return;
    }
    submittingRef.current = true;
    setSubmitting(true);
    setError('');
    try {
      const created = await questionService.askQuestion({ productId, question: normalized }, token);
      limit.reset();
      setText('');
      setTouched(false);
      onSubmitted(created);
    } catch (err) {
      if (!limit.handleError(err)) setError(askQuestionErrorMessage(err));
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  const showValidation = touched && validation;

  return (
    <div className="review-modal-backdrop question-modal-backdrop" role="presentation" onClick={() => !submitting && onClose()}>
      <section className="question-ask-modal" role="dialog" aria-modal="true" aria-labelledby={`${fieldId}-title`} onClick={(e) => e.stopPropagation()}>
        <header className="question-ask-head">
          <span className="question-ask-icon" aria-hidden="true"><MessageCircleQuestion size={18} /></span>
          <div>
            <h2 id={`${fieldId}-title`}>Ask a Question</h2>
            <p className="question-ask-product">{productName}</p>
          </div>
          <button type="button" className="question-ask-close" aria-label="Close" onClick={onClose} disabled={submitting}><X size={16} /></button>
        </header>

        <form onSubmit={handleSubmit} noValidate>
          <label htmlFor={fieldId} className="question-ask-label">Your question</label>
          <textarea
            id={fieldId}
            ref={textareaRef}
            rows={4}
            value={text}
            maxLength={QUESTION_LIMITS.max + 50}
            onChange={(e) => { setText(e.target.value); if (error) setError(''); }}
            onBlur={() => setTouched(true)}
            disabled={submitting}
            placeholder="e.g. Is this available in a larger pack size?"
            aria-invalid={Boolean(showValidation)}
            aria-describedby={`${fieldId}-hint`}
          />
          <div className="question-ask-meta" id={`${fieldId}-hint`}>
            <span className={showValidation ? 'is-error' : ''}>
              {showValidation || `${QUESTION_LIMITS.min}–${QUESTION_LIMITS.max} characters. The store answers publicly; your question shows once answered.`}
            </span>
            <span className={`question-ask-count${remaining < 0 ? ' is-error' : remaining <= 50 ? ' is-near' : ''}`} aria-live="polite">
              {remaining >= 0 ? `${remaining} left` : `${-remaining} over`}
            </span>
          </div>

          {error && <div className="review-toast is-error question-ask-error" role="alert"><span>{error}</span></div>}
          <RateLimitNotice limit={limit} />

          <div className="review-delete-actions question-ask-actions">
            <button type="button" className="btn outline" onClick={onClose} disabled={submitting}>Cancel</button>
            <button type="submit" className="btn primary" disabled={submitting || limit.active || (touched && Boolean(validation))}>
              {submitting ? <><LoaderCircle size={14} className="orders-spinning" /> Submitting…</> : 'Submit Question'}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
