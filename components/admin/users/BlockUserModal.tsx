'use client';

import React, { useEffect, useState } from 'react';
import { AlertTriangle, Ban, X } from 'lucide-react';
import { adminUserService } from '../../../services/admin/admin-user.service';
import {
  errorMessage,
  isStaffUser,
  userDisplayName,
  userRoleLabel,
} from '../../../lib/admin-users';
import type { AdminUser } from '../../../types/admin-user.types';

interface BlockUserModalProps {
  user: AdminUser | null;
  token: string | null;
  onClose: () => void;
  onResult: (message: string, ok: boolean) => void;
}

export default function BlockUserModal({
  user,
  token,
  onClose,
  onResult,
}: BlockUserModalProps) {
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!user) return;
    setReason('');
    setSubmitting(false);
    setError('');
  }, [user]);

  useEffect(() => {
    if (!user) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !submitting) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [user, submitting, onClose]);

  if (!user) return null;

  const staff = isStaffUser(user);
  const roles = (user.roles ?? []).map((role) => userRoleLabel(role)).join(', ') || '—';

  const submit = async () => {
    if (submitting) return;
    const trimmedReason = reason.trim();
    if (!trimmedReason) {
      setError('A block reason is required.');
      return;
    }
    if (!token) {
      setError('Please sign in again to block this user.');
      return;
    }

    setSubmitting(true);
    setError('');
    try {
      await adminUserService.block(user.publicId, { reason: trimmedReason }, token);
      onResult(
        `${userDisplayName(user)} has been blocked and signed out of all sessions.`,
        true,
      );
      onClose();
    } catch (cause: unknown) {
      setError(errorMessage(cause, 'Failed to block this user.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="modal-backdrop users-modal-backdrop" onClick={() => !submitting && onClose()}>
      <div
        className="modal users-modal block-user-modal"
        onClick={(event) => event.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="block-user-title"
      >
        <div className="users-modal-head">
          <div>
            <span className="users-modal-eyebrow is-danger">Restrict account</span>
            <h3 id="block-user-title">Block {userDisplayName(user)}</h3>
            <p className="muted">{user.email || 'No email'} · {roles}</p>
          </div>
          <button
            type="button"
            className="icon-btn"
            onClick={onClose}
            disabled={submitting}
            aria-label="Close"
          >
            <X size={16} />
          </button>
        </div>

        <div className="review-alert">
          <AlertTriangle size={18} />
          <div>
            <b>This immediately revokes access</b>
            <span>
              The user is signed out of every device and cannot sign in until an authorised
              administrator unblocks the account.
            </span>
          </div>
        </div>

        {staff && (
          <div className="users-staff-warning">
            This is a staff account. Blocking staff requires SUPER_ADMIN permission and may remove
            access to operational tools.
          </div>
        )}

        <label className="field" style={{ marginTop: 4 }}>
          <span>Block reason</span>
          <textarea
            rows={4}
            value={reason}
            onChange={(event) => { setReason(event.target.value); setError(''); }}
            placeholder="Explain why this account is being blocked"
            maxLength={500}
            disabled={submitting}
            style={{ resize: 'vertical', minHeight: 94 }}
          />
          <small className="field-hint">
            Required · {reason.length}/500 · This internal note is not shown to the customer.
          </small>
        </label>

        {error && <div className="auth-error" style={{ marginTop: 14 }}>{error}</div>}

        <div className="modal-actions">
          <button type="button" className="btn ghost" onClick={onClose} disabled={submitting}>
            Cancel
          </button>
          <button
            type="button"
            className="btn primary users-danger-btn"
            onClick={submit}
            disabled={submitting}
          >
            {submitting ? 'Blocking…' : <><Ban size={15} /> Block User</>}
          </button>
        </div>
      </div>
    </div>
  );
}
