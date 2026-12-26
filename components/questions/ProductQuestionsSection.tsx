'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { CheckCircle2, ChevronLeft, ChevronRight, MessageCircleQuestion, RefreshCw, X } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { questionService } from '../../services/question.service';
import { formatQuestionDate } from '../../lib/questions';
import type { PublicQuestion, QuestionPage } from '../../types/question.types';
import AskQuestionModal from './AskQuestionModal';

const PAGE_SIZE = 5;

interface ProductQuestionsSectionProps {
  productId: string;
  productSlug: string;
  productName: string;
}

/**
 * Answered questions for the product page (GET /public/catalog/products/{slug}/questions)
 * plus "Ask a Question" (POST /me/questions). New questions are PENDING, so they are not
 * listed here until the store answers them.
 */
export default function ProductQuestionsSection({ productId, productSlug, productName }: ProductQuestionsSectionProps) {
  const { accessToken, requireAuth } = useAuth();
  const [page, setPage] = useState(0);
  const [data, setData] = useState<QuestionPage<PublicQuestion> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);
  const [askOpen, setAskOpen] = useState(false);
  const [toast, setToast] = useState('');

  // A new product starts again at the first page.
  useEffect(() => {
    setPage(0);
    setData(null);
    setToast('');
  }, [productSlug]);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError('');
    questionService
      .getProductQuestions(productSlug, page, PAGE_SIZE, controller.signal)
      .then((res) => {
        if (controller.signal.aborted) return;
        setData({
          content: Array.isArray(res?.content) ? res.content : [],
          page: res?.page ?? page,
          size: res?.size ?? PAGE_SIZE,
          totalElements: res?.totalElements ?? 0,
          totalPages: res?.totalPages ?? 0,
        });
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        const status = (err as { status?: number } | null)?.status;
        setError(status === 404
          ? 'Questions aren’t available for this product.'
          : 'We couldn’t load questions right now.');
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [productSlug, page, reloadKey]);

  const openAsk = useCallback(() => {
    // Guests sign in through the existing auth modal, then the form opens on this product.
    requireAuth(() => setAskOpen(true));
  }, [requireAuth]);

  const closeAsk = useCallback(() => setAskOpen(false), []);

  const questions = data?.content ?? [];
  const totalPages = data?.totalPages ?? 0;
  const total = data?.totalElements ?? 0;

  return (
    <section className="wrap product-reviews-section product-questions-section" id="questions" aria-labelledby="product-questions-title">
      <div className="product-reviews-heading">
        <div>
          <p className="eyebrow">CUSTOMER QUESTIONS</p>
          <h2 id="product-questions-title">Questions &amp; Answers</h2>
        </div>
        {total > 0 && <div className="product-review-summary"><span>{total} answered question{total === 1 ? '' : 's'}</span></div>}
      </div>

      <div className="product-review-action question-action-row">
        <button className="btn primary" type="button" onClick={openAsk}>
          <MessageCircleQuestion size={14} /> Ask a Question
        </button>
        {accessToken && <Link className="text-link question-mine-link" href="/account/questions">My questions</Link>}
      </div>

      {toast && (
        <div className="review-toast" role="status">
          <CheckCircle2 size={15} />
          <span>{toast} <Link href="/account/questions">View my questions</Link></span>
          <button type="button" aria-label="Dismiss notification" onClick={() => setToast('')}><X size={14} /></button>
        </div>
      )}

      {error ? (
        <div className="product-review-message is-error" role="alert">
          <span>{error}</span>
          <button type="button" className="btn outline small" onClick={() => setReloadKey((v) => v + 1)}>
            <RefreshCw size={14} /> Retry
          </button>
        </div>
      ) : loading && !data ? (
        <div className="question-list" aria-busy="true" aria-label="Loading questions">
          {[0, 1].map((i) => (
            <div key={i} className="question-card question-skeleton" aria-hidden="true">
              <div className="skeleton" style={{ width: '70%', height: 12, marginBottom: 10 }} />
              <div className="skeleton" style={{ width: '95%', height: 10, marginBottom: 6 }} />
              <div className="skeleton" style={{ width: '50%', height: 10 }} />
            </div>
          ))}
        </div>
      ) : questions.length > 0 ? (
        <>
          <div className={`question-list${loading ? ' is-refreshing' : ''}`}>
            {questions.map((q) => (
              <article className="question-card" key={q.questionId}>
                <div className="question-row">
                  <span className="question-tag is-q" aria-hidden="true">Q</span>
                  <div className="question-body">
                    <p className="question-text">{q.question}</p>
                    {(q.authorName || q.askedAt) && (
                      <p className="question-meta">
                        {[q.authorName ? `Asked by ${q.authorName}` : '', formatQuestionDate(q.askedAt)].filter(Boolean).join(' · ')}
                      </p>
                    )}
                  </div>
                </div>
                {q.answer && (
                  <div className="question-row is-answer">
                    <span className="question-tag is-a" aria-hidden="true">A</span>
                    <div className="question-body">
                      <p className="question-answer">{q.answer}</p>
                      <p className="question-meta">
                        Answered by the store{q.answeredAt && formatQuestionDate(q.answeredAt) ? ` · ${formatQuestionDate(q.answeredAt)}` : ''}
                      </p>
                    </div>
                  </div>
                )}
              </article>
            ))}
          </div>
          {totalPages > 1 && (
            <div className="review-pagination">
              <button type="button" className="btn outline small" onClick={() => setPage((v) => Math.max(0, v - 1))} disabled={page <= 0 || loading}>
                <ChevronLeft size={14} /> Previous
              </button>
              <span>Page {page + 1} of {totalPages}</span>
              <button type="button" className="btn outline small" onClick={() => setPage((v) => Math.min(totalPages - 1, v + 1))} disabled={page + 1 >= totalPages || loading}>
                Next <ChevronRight size={14} />
              </button>
            </div>
          )}
        </>
      ) : (
        <div className="product-reviews-empty">
          <p>No answered questions yet. Have a question about this product? Ask it and the store will answer.</p>
        </div>
      )}

      <AskQuestionModal
        open={askOpen}
        productId={productId}
        productName={productName}
        token={accessToken}
        onClose={closeAsk}
        onSubmitted={() => {
          setAskOpen(false);
          setToast('Thanks! Your question was sent. It will appear here once the store answers it.');
        }}
      />
    </section>
  );
}
