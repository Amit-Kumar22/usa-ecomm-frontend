'use client';

import React from 'react';

interface PageSummaryProps {
  loading: boolean;
  /** Total records the API reported. */
  total: number;
  /** Set when the list could not be loaded. */
  error?: string | null;
  /** The usual "Showing page X of Y" text; used once there are records. */
  children: React.ReactNode;
}

/** Page counter under a table. Says "loading" or "not available" instead of a false "page 0 of 0". */
export default function PageSummary({ loading, total, error, children }: PageSummaryProps) {
  if (total > 0) return <>{children}</>;
  if (loading) return <>Loading page details…</>;
  if (error) return <>Page details not available</>;
  return <>No records to show</>;
}
