'use client';

import React, { useEffect, useState } from 'react';
import { Mail, UserPlus, X } from 'lucide-react';
import { adminUserService } from '../../../services/admin/admin-user.service';
import {
  errorMessage,
  INVITE_ROLE_OPTIONS,
  validateEmail,
  validatePhone,
} from '../../../lib/admin-users';
import type { InviteUserRole } from '../../../types/admin-user.types';

interface InviteUserModalProps {
  open: boolean;
  token: string | null;
  onClose: () => void;
  onResult: (message: string, ok: boolean) => void;
}

export default function InviteUserModal({
  open,
  token,
  onClose,
  onResult,
}: InviteUserModalProps) {
  const [email, setEmail] = useState('');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [roles, setRoles] = useState<InviteUserRole[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setEmail('');
    setFullName('');
    setPhone('');
    setRoles([]);
    setSubmitting(false);
    setError('');
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !submitting) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, submitting, onClose]);

  if (!open) return null;

  const toggleRole = (role: InviteUserRole) => {
    setRoles((current) => (
      current.includes(role)
        ? current.filter((value) => value !== role)
        : [...current, role]
    ));
    setError('');
  };

  const submit = async () => {
    if (submitting) return;
    const trimmedEmail = email.trim();
    const trimmedName = fullName.trim();
    const trimmedPhone = phone.trim();

    if (!trimmedEmail) {
      setError('Email address is required.');
      return;
    }
    if (!validateEmail(trimmedEmail)) {
      setError('Enter a valid email address.');
      return;
    }
    if (!trimmedName) {
      setError('Full name is required.');
      return;
    }
    if (!validatePhone(trimmedPhone)) {
      setError('Phone must be in international format, for example +14155550123.');
      return;
    }
    if (roles.length === 0) {
      setError('Select at least one staff role.');
      return;
    }
    if (!token) {
      setError('Please sign in again to invite a user.');
      return;
    }

    setSubmitting(true);
    setError('');
    try {
      await adminUserService.invite(
        {
          email: trimmedEmail,
          fullName: trimmedName,
          ...(trimmedPhone ? { phone: trimmedPhone } : {}),
          roles,
        },
        token,
      );
      onResult(
        `Invitation sent to ${trimmedEmail}. They have 72 hours to set their password.`,
        true,
      );
      onClose();
    } catch (cause: unknown) {
      setError(errorMessage(cause, 'Failed to send the invitation.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="modal-backdrop users-modal-backdrop" onClick={() => !submitting && onClose()}>
      <div
        className="modal users-modal invite-user-modal"
        onClick={(event) => event.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="invite-user-title"
      >
        <div className="users-modal-head">
          <div>
            <span className="users-modal-eyebrow">Add staff access</span>
            <h3 id="invite-user-title">Invite a User</h3>
            <p className="muted">The backend emails a secure invitation link that expires in 72 hours.</p>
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

        <div className="users-form-grid">
          <label className="field">
            <span>Email address</span>
            <input
              type="email"
              value={email}
              onChange={(event) => { setEmail(event.target.value); setError(''); }}
              placeholder="name@example.com"
              maxLength={254}
              autoComplete="email"
              disabled={submitting}
            />
          </label>

          <label className="field">
            <span>Full name</span>
            <input
              value={fullName}
              onChange={(event) => { setFullName(event.target.value); setError(''); }}
              placeholder="Ravi Ranjan"
              maxLength={120}
              autoComplete="name"
              disabled={submitting}
            />
          </label>

          <label className="field users-form-full">
            <span>Phone <small className="field-hint">(optional)</small></span>
            <input
              value={phone}
              onChange={(event) => { setPhone(event.target.value); setError(''); }}
              placeholder="+14155550123"
              maxLength={16}
              autoComplete="tel"
              disabled={submitting}
            />
          </label>
        </div>

        <div className="users-role-block">
          <div className="users-role-heading">
            <span>Staff roles</span>
            <small>Choose every role this user should receive.</small>
          </div>
          <div className="users-role-options">
            {INVITE_ROLE_OPTIONS.map((role) => {
              const selected = roles.includes(role.value);
              return (
                <button
                  key={role.value}
                  type="button"
                  className={`users-role-option ${selected ? 'is-selected' : ''}`}
                  onClick={() => toggleRole(role.value)}
                  aria-pressed={selected}
                  disabled={submitting}
                >
                  <span className={`users-role-check ${selected ? 'is-checked' : ''}`} aria-hidden="true">
                    {selected ? '✓' : ''}
                  </span>
                  <span className="users-role-copy">
                    <b>{role.label}</b>
                    <small>{role.description}</small>
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="users-invite-note">
          <Mail size={16} />
          <span>No password is created here. The invitation email lets the user set their own password.</span>
        </div>

        {error && <div className="auth-error" style={{ marginTop: 14 }}>{error}</div>}

        <div className="modal-actions">
          <button type="button" className="btn ghost" onClick={onClose} disabled={submitting}>
            Cancel
          </button>
          <button type="button" className="btn primary" onClick={submit} disabled={submitting}>
            {submitting ? 'Sending…' : <><UserPlus size={15} /> Send Invitation</>}
          </button>
        </div>
      </div>
    </div>
  );
}
