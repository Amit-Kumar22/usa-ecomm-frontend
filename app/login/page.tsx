'use client';

import LoginForm from '../../components/auth/LoginForm';
import Link from 'next/link';

export default function LoginPage() {
  return (
    <main className="auth-page">
      <div className="auth-card">
        <div className="auth-card-brand"><span className="brand-mark">BB</span><div><strong>BIHAR</strong><small>BASKET</small></div></div>
        <h1>Welcome back</h1>
        <p className="auth-sub">Sign in to continue shopping.</p>
        <LoginForm />
        <p className="auth-switch">No account? <Link href="/register">Create one</Link></p>
      </div>
    </main>
  );
}