'use client';

import Link from 'next/link';

export default function PolicyPageError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <main className="policy-page">
      <section className="policy-error wrap" role="alert">
        <h1>Page temporarily unavailable</h1>
        <p>We couldn&apos;t load this page right now. Please try again.</p>
        <div className="policy-error-actions">
          <button type="button" className="btn primary" onClick={reset}>
            Try again
          </button>
          <Link className="btn ghost" href="/">
            Back to home
          </Link>
        </div>
      </section>
    </main>
  );
}
