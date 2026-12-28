'use client';

import { useRouter } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';

/** True when "back" leads somewhere. history.length alone also counts forward entries. */
function hasPreviousPage(): boolean {
  const nav = (window as Window & { navigation?: { canGoBack?: boolean } }).navigation;
  if (typeof nav?.canGoBack !== 'boolean') return window.history.length > 1;
  // canGoBack only knows this site; a referrer means another site linked here.
  return nav.canGoBack || (window.history.length > 1 && Boolean(document.referrer));
}

/** Previous page, or the homepage when the link was opened directly. */
export default function GoBackButton({ className }: { className?: string }) {
  const router = useRouter();
  return (
    <button type="button" className={className} onClick={() => (hasPreviousPage() ? router.back() : router.push('/'))}>
      <ArrowLeft size={17} aria-hidden="true" /> Go Back
    </button>
  );
}
