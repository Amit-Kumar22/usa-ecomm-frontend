'use client';

import React, { useEffect, useRef, useState } from 'react';
import { LockOpen, X } from 'lucide-react';
import { adminUserService } from '../../../services/admin/admin-user.service';
import { errorMessage, userDisplayName } from '../../../lib/admin-users';
import type { AdminUser } from '../../../types/admin-user.types';

interface UnblockUserModalProps {
  user: AdminUser | null;
  token: string | null;
  onClose: () => void;
  onResult: (message: string, ok: boolean) => void;
}

export default function UnblockUserModal({ user, token, onClose, onResult }: UnblockUserModalProps) {
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const submittingRef = useRef(false);

  useEffect(() => { setError(''); }, [user]);

  useEffect(() => {
    if (!user) return undefined;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !submittingRef.current) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [user, onClose]);

  if (!user) return null;

  const submit = async () => {
    if (submittingRef.current) return;
    submittingRef.current = true;
    setSubmitting(true);
    setError('');
    try {
      await adminUserService.unblock(user.publicId, token);
      onResult(`${userDisplayName(user)} has been unblocked and can sign in again.`, true);
    } catch (cause: unknown) {
      setError(errorMessage(cause, 'Failed to unblock this user.'));
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  return (
    <div className="modal-backdrop users-modal-backdrop" onClick={() => !submitting && onClose()}>
      <div className="modal users-modal" onClick={(event) => event.stopPropagation()} role="dialog" aria-modal="true" aria-labelledby="unblock-user-title">
        <div className="users-modal-head">
          <div>
            <span className="users-modal-eyebrow">Restore account</span>
            <h3 id="unblock-user-title">Unblock {userDisplayName(user)}?</h3>
            <p className="muted">{user.email || 'No email'}</p>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} disabled={submitting} aria-label="Close"><X size={16} /></button>
        </div>
        <p style={{ margin: 0 }}>They will be able to sign in and use their account again.</p>
        {error && <div className="auth-error" style={{ marginTop: 14 }} role="alert">{error}</div>}
        <div className="modal-actions">
          <button type="button" className="btn ghost" onClick={onClose} disabled={submitting}>Cancel</button>
          <button type="button" className="btn primary" onClick={() => void submit()} disabled={submitting}>
            {submitting ? 'Unblocking…' : <><LockOpen size={15} /> Unblock User</>}
          </button>
        </div>
      </div>
    </div>
  );
}
