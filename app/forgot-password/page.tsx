'use client';

import ForgotPasswordForm from '../../components/auth/ForgotPasswordForm';
import Link from 'next/link';

export default function ForgotPasswordPage() {
  return (
    <main className="auth-page">
      <div className="auth-card">
        <h1>Forgot password</h1>
        <ForgotPasswordForm />
        <p className="auth-switch"><Link href="/login">Back to sign in</Link></p>
      </div>
    </main>
  );
}