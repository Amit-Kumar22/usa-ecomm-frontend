'use client';

import React from 'react';
import type { AdminErrorInfo } from '../../../lib/admin-api-errors';

interface AdminErrorAlertProps {
  error: AdminErrorInfo | null;
  action?: React.ReactNode;
  style?: React.CSSProperties;
}

/** Error banner that also lists field-level problems returned by the backend. */
export default function AdminErrorAlert({ error, action, style }: AdminErrorAlertProps) {
  if (!error) return null;
  return (
    <div className="auth-error admin-error-alert" role="alert" style={{ marginBottom: 14, textAlign: 'left', ...style }}>
      <div>{error.message}</div>
      {error.details.length > 0 && (
        <ul className="admin-error-list">
          {error.details.map((d) => (
            <li key={d}>{d}</li>
          ))}
        </ul>
      )}
      {action && <div className="admin-error-action">{action}</div>}
    </div>
  );
}
