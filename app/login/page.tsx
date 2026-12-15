'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import LoginForm from '../../components/auth/LoginForm';
import { isStaffRole } from '../../lib/authHelpers';

export default function LoginPage() {
  const router = useRouter();

  return (
    <main className="auth-page auth-login-page">
      <section className="auth-login-promo">
        <Link href="/" className="auth-login-brand" aria-label="Bihar Basket home">
          <span className="auth-login-brand-logo"><img src="/logo.jpeg" alt="" /></span>
          <span className="auth-login-brand-copy">
            <strong>Bihar Basket</strong>
            <small>Authentic flavours of Bihar</small>
          </span>
        </Link>
        <div className="auth-login-promo-copy">
          <h2>Home food from Bihar, one sign-in away.</h2>
          <p>Track orders, save addresses, get back-in-stock alerts and review what you loved.</p>
        </div>
        <p className="auth-login-promo-note">Your cart stays with you when you sign in.</p>
      </section>
      <section className="auth-login-form-panel" aria-label="Sign in">
        <div className="auth-card">
          <div className="auth-tabs" aria-label="Account options">
            <span className="active" aria-current="page">Sign in</span>
            <Link href="/register">Create account</Link>
          </div>
          <h1>Welcome back</h1>
          <p className="auth-sub">Sign in to continue shopping.</p>
          <div className="auth-login-divider"><span>Sign in with email</span></div>
          <LoginForm
            onSuccess={(session) => {
              if (!isStaffRole(session?.user?.role)) router.push('/');
            }}
          />
        </div>
      </section>
    </main>
  );
}
