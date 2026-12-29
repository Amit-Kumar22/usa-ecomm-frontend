'use client';

import React from 'react';
import { useStaff } from '../../hooks/use-staff-names';

interface StaffNameProps {
  /** Staff user id as the API sends it; also accepts an email, `system` or `PAYPAL`. */
  id?: string | null;
  /** Adds the email (or role) under the name. */
  showDetail?: boolean;
  /** Shown when the id belongs to nobody we can look up. */
  fallback?: string;
  /** Shown when the record has no id at all. */
  empty?: string;
}

/** The person behind a staff id. Never shows the id itself. */
export default function StaffName({ id, showDetail = false, fallback, empty = '—' }: StaffNameProps) {
  const staff = useStaff([id]);
  if (!id?.trim()) return <>{empty}</>;
  const person = staff(id, fallback);
  if (!person) return <span className="muted">Loading…</span>;
  return (
    <>
      {person.name}
      {showDetail && person.detail && <small className="adm-ret-block">{person.detail}</small>}
    </>
  );
}
