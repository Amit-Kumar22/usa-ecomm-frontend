import React, { Suspense } from 'react';
import UnsubscribeForm from '../../../components/notifications/UnsubscribeForm';

export default function UnsubscribePage() {
  return (
    <Suspense
      fallback={
        <main className="notification-unsubscribe-page" aria-busy="true">
          <p>Loading email preferences…</p>
        </main>
      }
    >
      <UnsubscribeForm />
    </Suspense>
  );
}
