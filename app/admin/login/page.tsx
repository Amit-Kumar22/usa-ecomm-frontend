'use client';

import LoginForm from '../../../components/auth/LoginForm';

export default function AdminLoginPage() {
  return (
    <main className="auth-page admin-login-page">
      <div className="auth-card">
        <div className="auth-card-brand"><span className="brand-mark">BB</span><div><strong>BIHAR</strong><small>ADMIN</small></div></div>
        <h1>Admin sign in</h1>
        <p className="auth-sub">Authorised personnel only.</p>
        <LoginForm />
      </div>
    </main>
  );
}