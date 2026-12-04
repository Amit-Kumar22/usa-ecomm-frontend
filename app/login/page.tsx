'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import LoginForm from '../../components/auth/LoginForm';
import { isStaffRole } from '../../lib/authHelpers';

export default function LoginPage() {
  const router = useRouter();

  return (
    <main className="auth-page">
      <div className="auth-card">
        <Link href="/" className="auth-card-brand">
          <span className="brand-mark">BB</span>
          <div><strong>BIHAR</strong><small>BASKET</small></div>
        </Link>
        <h1>Welcome back</h1>
        <p className="auth-sub">Sign in to continue shopping.</p>
        <LoginForm
          onSuccess={(session) => {
            if (!isStaffRole(session?.user?.role)) router.push('/');
          }}
        />
        <p className="auth-switch">No account? <Link href="/register">Create one</Link></p>
      </div>
    </main>
  );
}
