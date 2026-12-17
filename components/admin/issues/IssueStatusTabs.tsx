'use client';

import React from 'react';
import Link from 'next/link';
import { ISSUE_STATUS_TABS } from '../../../lib/issues';
import type { IssueSummaryCounts } from '../../../hooks/use-issues';
import type { IssueStatusFilter } from '../../../types/issue.types';

interface IssueStatusTabsProps {
  status: IssueStatusFilter;
  counts: IssueSummaryCounts;
  loading?: boolean;
  summaryError?: string;
}

function countForStatus(status: IssueStatusFilter, counts: IssueSummaryCounts): number {
  switch (status) {
    case 'OPEN':
      return counts.open;
    case 'REFUND_APPROVED':
      return counts.refundApproved;
    case 'RESHIP_APPROVED':
      return counts.reshipApproved;
    case 'EXCHANGE_APPROVED':
      return counts.exchangeApproved;
    case 'REJECTED':
      return counts.rejected;
    default:
      return counts.total;
  }
}

export default function IssueStatusTabs({
  status,
  counts,
  loading = false,
  summaryError,
}: IssueStatusTabsProps) {
  return (
    <div className="issue-tabs-wrap">
      <nav className="issue-status-tabs" aria-label="Filter issues by status">
        {ISSUE_STATUS_TABS.map((tab) => {
          const active = status === tab.status;
          return (
            <Link
              key={tab.label}
              href={tab.href}
              className={`issue-status-tab ${active ? 'is-active' : ''}`}
              aria-current={active ? 'page' : undefined}
            >
              <span>{tab.label}</span>
              {!loading && !summaryError && (
                <b>{countForStatus(tab.status, counts)}</b>
              )}
            </Link>
          );
        })}
      </nav>
      {summaryError && <span className="issue-tabs-note">{summaryError}</span>}
    </div>
  );
}
