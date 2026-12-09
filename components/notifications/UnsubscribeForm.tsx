'use client';

import React, { useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { MailCheck } from 'lucide-react';
import { notificationService } from '../../services/notification.service';

export default function UnsubscribeForm() {
  const searchParams = useSearchParams();
  const token = searchParams.get('token')?.trim() ?? '';
  const [submitting, setSubmitting] = useState(false);
  const [complete, setComplete] = useState(false);
  const [error, setError] = useState('');

  const handleUnsubscribe = async () => {
    if (!token || submitting || complete) return;
    setSubmitting(true);
    setError('');
    try {
      await notificationService.unsubscribe(token);
      setComplete(true);
    } catch (requestError: unknown) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : 'Unable to update your email preferences.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="notification-unsubscribe-page">
      <section className="notification-unsubscribe-card">
        <span className="notification-unsubscribe-icon" aria-hidden="true">
          <MailCheck size={18} />
        </span>
        <h1>Email preferences</h1>
        {complete ? (
          <p role="status">
            Marketing emails have been turned off. Order-related emails will continue.
          </p>
        ) : token ? (
          <>
            <p>
              Unsubscribe from marketing emails. You will still receive important
              order-related emails.
            </p>
            {error && <p className="notification-unsubscribe-error" role="alert">{error}</p>}
            <button
              type="button"
              onClick={() => void handleUnsubscribe()}
              disabled={submitting}
            >
              {submitting ? 'Updating…' : 'Unsubscribe'}
            </button>
          </>
        ) : (
          <p role="alert">
            This unsubscribe link is missing its token. Please use the link from your email.
          </p>
        )}
      </section>
    </main>
  );
}
