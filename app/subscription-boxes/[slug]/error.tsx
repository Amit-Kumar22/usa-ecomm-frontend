'use client';

import { startTransition } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import StoreHeader from '../../../components/layout/StoreHeader';

export default function PlanError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const router = useRouter();
  // The plan is loaded on the server, so ask the server again before rendering again.
  const retry = () => startTransition(() => { router.refresh(); reset(); });
  return (
    <main className="sbx-page">
      <StoreHeader showSubNav />
      <div className="wrap page-loading" role="alert">
        <h1>We could not load this subscription box</h1>
        <p>Please check your connection and try again.</p>
        <div className="btn-row" style={{ justifyContent: 'center', flexWrap: 'wrap' }}>
          <button type="button" className="btn primary" onClick={retry}>Try again</button>
          <Link className="btn ghost" href="/subscription-boxes">Back to Subscription Plans</Link>
        </div>
      </div>
    </main>
  );
}
