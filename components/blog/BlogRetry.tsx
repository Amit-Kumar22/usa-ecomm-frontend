'use client';

import { useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { RotateCw } from 'lucide-react';

/** Asks the server for the page again. `onRetry` also clears an error boundary. */
export default function BlogRetry({ onRetry }: { onRetry?: () => void }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  return (
    <button
      type="button"
      className="btn primary"
      disabled={pending}
      onClick={() => startTransition(() => {
        router.refresh();
        onRetry?.();
      })}
    >
      <RotateCw size={15} aria-hidden="true" /> {pending ? 'Trying again…' : 'Try again'}
    </button>
  );
}
