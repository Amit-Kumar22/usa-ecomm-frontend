import type { Metadata } from 'next';
import SetNewPassword from '../../components/auth/SetNewPassword';

// The address holds a one-time token: keep it out of search engines and Referer headers.
export const metadata: Metadata = {
  title: 'Set Your Password | SanskarVirasat',
  robots: { index: false, follow: false },
  referrer: 'no-referrer',
};

/** Staff invitation emails link here: /accept-invite?token=... */
export default function AcceptInvitePage({ searchParams }: { searchParams: { token?: string | string[] } }) {
  return <SetNewPassword kind="invite" token={searchParams.token} />;
}
