import type { Metadata } from 'next';
import SetNewPassword from '../../components/auth/SetNewPassword';

// The address holds a one-time token: keep it out of search engines and Referer headers.
export const metadata: Metadata = {
  title: 'Set New Password | SanskarVirasat',
  robots: { index: false, follow: false },
  referrer: 'no-referrer',
};

export default function ResetPasswordPage({ searchParams }: { searchParams: { token?: string | string[] } }) {
  return <SetNewPassword kind="reset" token={searchParams.token} />;
}
