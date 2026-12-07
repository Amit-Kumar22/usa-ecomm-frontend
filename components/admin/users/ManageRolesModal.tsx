'use client';

import React, { useEffect, useState } from 'react';
import { ShieldCheck, X } from 'lucide-react';
import { adminUserService } from '../../../services/admin/admin-user.service';
import {
  errorMessage,
  MANAGEABLE_ROLE_OPTIONS,
  userDisplayName,
  userRoleLabel,
} from '../../../lib/admin-users';
import type { AdminUser, ManageableUserRole } from '../../../types/admin-user.types';

interface ManageRolesModalProps {
  user: AdminUser | null;
  token: string | null;
  onClose: () => void;
  onResult: (message: string, ok: boolean) => void;
}

const MANAGEABLE_ROLES = new Set<string>(MANAGEABLE_ROLE_OPTIONS.map((option) => option.value));

export default function ManageRolesModal({
  user,
  token,
  onClose,
  onResult,
}: ManageRolesModalProps) {
  const [roles, setRoles] = useState<ManageableUserRole[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!user) return;
    setRoles(
      (user.roles ?? []).filter((role): role is ManageableUserRole => MANAGEABLE_ROLES.has(role)),
    );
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

  const toggleRole = (role: ManageableUserRole) => {
    setRoles((current) => (
      current.includes(role)
        ? current.filter((value) => value !== role)
        : [...current, role]
    ));
    setError('');
  };

  const submit = async () => {
    if (submitting) return;
    if (roles.length === 0) {
      setError('Select at least one role.');
      return;
    }
    if (!token) {
      setError('Please sign in again to update roles.');
      return;
    }

    setSubmitting(true);
    setError('');
    try {
      await adminUserService.updateRoles(user.publicId, { roles }, token);
      onResult(
        `Roles updated for ${userDisplayName(user)}. Active sessions were revoked.`,
        true,
      );
      onClose();
    } catch (cause: unknown) {
      setError(errorMessage(cause, 'Failed to update this user’s roles.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="modal-backdrop users-modal-backdrop" onClick={() => !submitting && onClose()}>
      <div
        className="modal users-modal manage-roles-modal"
        onClick={(event) => event.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="manage-roles-title"
      >
        <div className="users-modal-head">
          <div>
            <span className="users-modal-eyebrow">Access control</span>
            <h3 id="manage-roles-title">Manage Roles</h3>
            <p className="muted">
              {userDisplayName(user)} · Current: {(user.roles ?? []).map((role) => userRoleLabel(role)).join(', ') || '—'}
            </p>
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

        <div className="users-staff-warning">
          Saving replaces the user’s current roles and revokes all active sessions.
        </div>

        <div className="users-role-options is-manage">
          {MANAGEABLE_ROLE_OPTIONS.map((role) => {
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

        <p className="users-role-help">
          SUPER_ADMIN cannot be granted or removed through this screen.
        </p>

        {error && <div className="auth-error" style={{ marginTop: 14 }}>{error}</div>}

        <div className="modal-actions">
          <button type="button" className="btn ghost" onClick={onClose} disabled={submitting}>
            Cancel
          </button>
          <button type="button" className="btn primary" onClick={submit} disabled={submitting}>
            {submitting ? 'Saving…' : <><ShieldCheck size={15} /> Save Roles</>}
          </button>
        </div>
      </div>
    </div>
  );
}
