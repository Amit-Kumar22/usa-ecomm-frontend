'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import LoginForm from '../../components/auth/LoginForm';
import { safeRedirectPath } from '../../lib/safeRedirect';

export default function LoginPage() {
  // ?redirect=/products/x returns the customer there after signing in.
  const [redirectTo, setRedirectTo] = useState<string | null>(null);
  useEffect(() => {
    setRedirectTo(safeRedirectPath(new URLSearchParams(window.location.search).get('redirect')));
  }, []);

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
          <LoginForm redirectTo={redirectTo} />
        </div>
      </section>
    </main>
  );
}
