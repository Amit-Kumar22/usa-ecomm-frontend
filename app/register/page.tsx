'use client';

import RegisterForm from '../../components/auth/RegisterForm';
import Link from 'next/link';

export default function RegisterPage() {
  return (
    <main className="auth-page auth-login-page auth-register-page">
      <section className="auth-login-promo">
        <Link href="/" className="auth-login-brand" aria-label="Bihar Basket home">
          <span className="auth-login-brand-logo"><img src="/logo.jpeg" alt="" /></span>
          <span className="auth-login-brand-copy">
            <strong>Bihar Basket</strong>
            <small>Authentic flavours of Bihar</small>
          </span>
        </Link>
        <div className="auth-login-promo-copy">
          <h2>Home food from Bihar, one account away.</h2>
          <p>Save your favourite regional treats and keep every order close at hand.</p>
        </div>
        <p className="auth-login-promo-note">A taste of home, delivered with care.</p>
      </section>
      <section className="auth-login-form-panel" aria-label="Create account">
        <div className="auth-card">
          <div className="auth-tabs" aria-label="Account options">
            <Link href="/login">Sign in</Link>
            <span className="active" aria-current="page">Create account</span>
          </div>
          <h1>Create account</h1>
          <p className="auth-sub">Join Bihar Basket for a seamless shopping experience.</p>
          <div className="auth-login-divider"><span>Your details</span></div>
          <RegisterForm />
        </div>
      </section>
    </main>
  );
}