'use client';

import React from 'react';
import PageSummary from '../PageSummary';
import { ChevronLeft, ChevronRight, MessageCircleQuestion, MessageSquareReply, Pencil, Trash2, XCircle } from 'lucide-react';
import AdminRowActions from '../AdminRowActions';
import { formatAdminQuestionDate, questionActions, statusClass } from '../../../lib/admin-questions';
import type { AdminQuestion } from '../../../types/admin-question.types';

interface AdminQuestionsTableProps {
  questions: AdminQuestion[];
  loading: boolean;
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
  searching: boolean;
  filtered: boolean;
  onPageChange: (page: number) => void;
  onSizeChange: (size: number) => void;
  onView: (q: AdminQuestion) => void;
  onAnswer: (q: AdminQuestion) => void;
  onReject: (q: AdminQuestion) => void;
  onDelete: (q: AdminQuestion) => void;
}

const COLUMNS = 8;

export default function AdminQuestionsTable({
  questions, loading, page, size, totalElements, totalPages, searching, filtered,
  onPageChange, onSizeChange, onView, onAnswer, onReject, onDelete,
}: AdminQuestionsTableProps) {
  return (
    <>
      <div className="table-wrap aq-table-wrap">
        <table className="data-table aq-table">
          <thead>
            <tr>
              <th>Customer</th>
              <th>Email</th>
              <th>Product</th>
              <th>Question</th>
              <th>Status</th>
              <th>Asked At</th>
              <th>Answered At</th>
              <th className="text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              Array.from({ length: 5 }, (_, i) => (
                <tr key={`sk-${i}`} className="aq-skeleton-row" aria-hidden="true">
                  {Array.from({ length: COLUMNS }, (__, c) => (
                    <td key={c}><span className="skeleton" style={{ display: 'block', height: 11, width: c === 3 ? '90%' : '70%' }} /></td>
                  ))}
                </tr>
              ))
            ) : questions.length === 0 ? (
              <tr className="aq-empty-row">
                <td colSpan={COLUMNS}>
                  <div className="payment-empty admin-review-empty">
                    <span className="payment-empty-icon"><MessageCircleQuestion size={20} /></span>
                    <b>{searching ? 'No questions on this page match your search' : filtered ? 'No questions match these filters' : 'No customer questions yet'}</b>
                    <span>{searching ? 'Search only covers the loaded page. Try another page or clear the search.' : 'Change the filters or refresh to check again.'}</span>
                  </div>
                </td>
              </tr>
            ) : (
              questions.map((q) => {
                const a = questionActions(q);
                return (
                  <tr key={q.questionId}>
                    <td data-label="Customer" className="aq-customer">{q.authorName || '—'}</td>
                    <td data-label="Email" className="aq-email">{q.authorEmail || <span className="muted">—</span>}</td>
                    <td data-label="Product" className="aq-product">{q.productName || '—'}</td>
                    <td data-label="Question" className="aq-question-cell">
                      <button type="button" className="aq-question-preview" onClick={() => onView(q)} title="View details">{q.question}</button>
                    </td>
                    <td data-label="Status"><span className={`badge admin-review-status aq-status ${statusClass(q.status)}`}>{q.status}</span></td>
                    <td data-label="Asked" className="aq-date">{formatAdminQuestionDate(q.askedAt) || '—'}</td>
                    <td data-label="Answered" className="aq-date">{formatAdminQuestionDate(q.answeredAt) || '—'}</td>
                    <td className="aq-actions-cell">
                      <AdminRowActions
                        view={{ onClick: () => onView(q), title: 'View details' }}
                        menuLabel={`More actions for question from ${q.authorName || 'customer'}`}
                        items={[
                          { label: 'Answer question', icon: <MessageSquareReply size={14} />, onClick: () => onAnswer(q), hidden: !a.canAnswer },
                          { label: 'Edit answer', icon: <Pencil size={14} />, onClick: () => onAnswer(q), hidden: !a.canEditAnswer },
                          { label: 'Reject question', icon: <XCircle size={14} />, onClick: () => onReject(q), hidden: !a.canReject, danger: true },
                          { label: 'Delete question', icon: <Trash2 size={14} />, onClick: () => onDelete(q), hidden: !a.canDelete, danger: true },
                        ]}
                      />
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      <div className="payment-pagination admin-review-pagination aq-pagination">
        <div>
          Showing <b>{totalElements === 0 ? 0 : page * size + 1}</b>–<b>{Math.min((page + 1) * size, totalElements)}</b> of <b>{totalElements}</b> questions
        </div>
        <div className="admin-review-pagination-actions">
          <select value={size} onChange={(e) => onSizeChange(Number(e.target.value))} aria-label="Questions per page">
            {[10, 20, 50, 100].map((v) => <option key={v} value={v}>{v} / page</option>)}
          </select>
          <button type="button" className="btn ghost small" onClick={() => onPageChange(page - 1)} disabled={page <= 0 || loading}>
            <ChevronLeft size={13} /> Prev
          </button>
          <span><PageSummary loading={loading} total={totalElements}>Page {page + 1} of {totalPages}</PageSummary></span>
          <button type="button" className="btn ghost small" onClick={() => onPageChange(page + 1)} disabled={page + 1 >= totalPages || loading}>
            Next <ChevronRight size={13} />
          </button>
        </div>
      </div>
    </>
  );
}
