import React from 'react';
import type { AuditAction } from '../../../types/admin-audit-log.types';
import styles from './AuditLogs.module.css';

const TONES: Record<AuditAction, string> = {
  CREATE: `green ${styles.create}`,
  UPDATE: 'blue',
  DELETE: 'red',
};

export default function AuditActionBadge({ action }: { action?: AuditAction | null }) {
  return <span className={`badge ${(action && TONES[action]) || 'gray'}`}>{action || '—'}</span>;
}
