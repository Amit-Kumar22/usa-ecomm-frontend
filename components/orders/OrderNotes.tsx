'use client';

import React, { useState } from 'react';
import { Loader2, MessageSquarePlus } from 'lucide-react';
import { adminOrdersService } from '../../services/admin/admin-orders.service';
import { errorMessage, formatDateTime } from '../../lib/admin-orders';
import StaffName from '../admin/StaffName';
import type { AdminOrder, OrderNote } from '../../types/admin-orders.types';

interface OrderNotesProps {
  orderId: string;
  notes?: OrderNote[] | null;
  token: string | null;
  canAddNote: boolean;
  onUpdated: (order: AdminOrder, message: string) => void;
}

export default function OrderNotes({ orderId, notes, token, canAddNote, onUpdated }: OrderNotesProps) {
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const list = Array.isArray(notes) ? [...notes] : [];
  list.sort((left, right) => {
    const leftTime = left.createdAt ? new Date(left.createdAt).getTime() : 0;
    const rightTime = right.createdAt ? new Date(right.createdAt).getTime() : 0;
    return (Number.isNaN(rightTime) ? 0 : rightTime) - (Number.isNaN(leftTime) ? 0 : leftTime);
  });

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = note.trim();
    if (!trimmed || submitting) return;
    setSubmitting(true);
    setError('');
    try {
      const updated = await adminOrdersService.addOrderNote(orderId, trimmed, token);
      setNote('');
      onUpdated(updated, 'Note added to the order.');
    } catch (cause) {
      setError(errorMessage(cause, 'Failed to add the note.'));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div>
      {list.length === 0 ? (
        <p className="orders-muted-note">No internal notes have been added yet.</p>
      ) : (
        <ul style={{ listStyle: 'none', padding: 0, margin: '0 0 16px', display: 'grid', gap: 10 }}>
          {list.map((entry, index) => (
            <li
              key={entry.publicId || `${entry.createdAt || 'note'}-${index}`}
              style={{
                border: '1px solid var(--line, #e7e4db)',
                borderRadius: 10,
                padding: '10px 12px',
                background: 'var(--surface-muted, #faf9f4)',
              }}
            >
              <div style={{ whiteSpace: 'pre-wrap', fontSize: 13 }}>{entry.note || '—'}</div>
              <div className="muted" style={{ fontSize: 11, marginTop: 6 }}>
                {formatDateTime(entry.createdAt)} · <StaffName id={entry.authorId} empty="Staff" />
              </div>
            </li>
          ))}
        </ul>
      )}

      {canAddNote ? (
        <form onSubmit={submit}>
          <label className="field" style={{ marginBottom: 10 }}>
            <span>Add internal note</span>
            <textarea
              rows={3}
              maxLength={2000}
              value={note}
              onChange={(event) => { setNote(event.target.value); setError(''); }}
              placeholder="Add context for other staff members"
              disabled={submitting}
              style={{ resize: 'vertical', minHeight: 70 }}
            />
            <small className="field-hint">{note.length}/2000 · Visible to staff only.</small>
          </label>
          {error && <div className="auth-error" style={{ marginBottom: 10 }} role="alert">{error}</div>}
          <button type="submit" className="btn primary small" disabled={submitting || !note.trim()}>
            {submitting ? <Loader2 size={14} className="spin" /> : <MessageSquarePlus size={14} />}
            {submitting ? 'Adding…' : 'Add Note'}
          </button>
        </form>
      ) : (
        <p className="orders-muted-note">Your role can view notes but cannot add new ones.</p>
      )}
    </div>
  );
}
