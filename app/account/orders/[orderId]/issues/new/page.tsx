'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { AlertCircle, ArrowLeft, RefreshCw } from 'lucide-react';
import ReportIssueModal from '../../../../../../components/orders/issues/ReportIssueModal';
import { useAuth } from '../../../../../../context/AuthContext';
import { errorMessage, errorStatus, issueReportingWindow } from '../../../../../../lib/issues';
import { orderService } from '../../../../../../services/order.service';
import { useOrderIssues } from '../../../../../../hooks/use-order-issues';
import type { OrderDetailsResponse } from '../../../../../../types/order.types';

export default function ReportOrderIssuePage() {
  const params = useParams<{ orderId: string }>();
  const orderId = Array.isArray(params.orderId) ? params.orderId[0] : params.orderId;
  const router = useRouter();
  const { accessToken, loading: authLoading, logout } = useAuth();
  const [detail, setDetail] = useState<OrderDetailsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const requestId = useRef(0);
  const { issues, loading: issuesLoading, error: issuesError, reload } = useOrderIssues(orderId || null);

  const loadOrder = useCallback(async () => {
    if (authLoading) return;
    if (!orderId) {
      setLoading(false);
      setError('The order identifier is missing.');
      return;
    }
    if (!accessToken) {
      setLoading(false);
      setError('Please sign in to report an issue for this order.');
      return;
    }
    const currentRequest = ++requestId.current;
    setLoading(true);
    setError('');
    try {
      const response = await orderService.getOrderDetails(orderId, accessToken);
      if (currentRequest === requestId.current) setDetail(response);
    } catch (cause) {
      if (currentRequest !== requestId.current) return;
      if (errorStatus(cause) === 401) {
        logout();
        return;
      }
      setError(errorStatus(cause) === 404
        ? 'This order could not be found or is not available to your account.'
        : errorMessage(cause));
    } finally {
      if (currentRequest === requestId.current) setLoading(false);
    }
  }, [accessToken, authLoading, logout, orderId]);

  useEffect(() => {
    void loadOrder();
    return () => { requestId.current += 1; };
  }, [loadOrder]);

  const order = detail?.order;
  const deadline = issueReportingWindow(detail?.reportIssuesUntil);
  const orderDetailsHref = `/account/orders/${encodeURIComponent(orderId)}`;

  return (
    <div className="order-issue-report-page">
      <Link className="order-issue-report-back" href={orderDetailsHref}>
        <ArrowLeft size={14} /> {order?.orderNumber ? `Order ${order.orderNumber}` : 'Back to order'}
      </Link>

      <header className="order-issue-report-heading">
        <h1 id="report-issue-title">Report a problem</h1>
        <p>
          {detail && deadline.canReport
            ? deadline.label
            : 'Tell us what went wrong with a product in this order.'}
        </p>
      </header>

      {loading || authLoading ? (
        <div className="order-issue-page-state" aria-live="polite">
          <RefreshCw size={17} className="orders-spinning" /> Loading order details…
        </div>
      ) : error ? (
        <div className="order-issue-page-state is-error">
          <div className="auth-error" role="alert"><AlertCircle size={15} /> {error}</div>
          <button className="btn outline" type="button" onClick={() => void loadOrder()}>
            <RefreshCw size={14} /> Try again
          </button>
        </div>
      ) : !detail || !order ? (
        <div className="order-issue-page-state is-error" role="alert">
          The order details could not be loaded.
        </div>
      ) : !deadline.canReport ? (
        <div className="order-issue-page-state is-closed" role="status">
          <AlertCircle size={16} /> {deadline.label}
        </div>
      ) : issuesLoading ? (
        <div className="order-issue-page-state" aria-live="polite">
          <RefreshCw size={17} className="orders-spinning" /> Checking previously reported quantities…
        </div>
      ) : issuesError ? (
        <div className="order-issue-page-state is-error">
          <div className="auth-error" role="alert"><AlertCircle size={15} /> {issuesError}</div>
          <button className="btn outline" type="button" onClick={reload}>
            <RefreshCw size={14} /> Try again
          </button>
        </div>
      ) : (
        <>
          <ReportIssueModal
            issues={issues}
            items={order.items ?? []}
            orderId={orderId}
            presentation="page"
            reportIssuesUntil={detail.reportIssuesUntil}
            onClose={() => router.push(orderDetailsHref)}
            onCreated={() => router.replace(`${orderDetailsHref}?issueSubmitted=true`)}
          />
          <p className="order-issue-report-response-time">
            Our team replies within 2 business days with a refund, replacement, or an explanation.
          </p>
        </>
      )}
    </div>
  );
}
