'use client';

import RegisterForm from '../../components/auth/RegisterForm';
import Link from 'next/link';

export default function RegisterPage() {
  return (
    <main className="auth-page">
      <div className="auth-card">
        <div className="auth-card-brand"><span className="brand-mark">BB</span><div><strong>BIHAR</strong><small>BASKET</small></div></div>
        <h1>Create account</h1>
        <p className="auth-sub">Join Bihar Basket for a seamless shopping experience.</p>
        <RegisterForm />
        <p className="auth-switch">Already have an account? <Link href="/login">Sign in</Link></p>
      </div>
    </main>
  );
}