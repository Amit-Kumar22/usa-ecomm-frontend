'use client';

import React from 'react';
import { useSearchParams } from 'next/navigation';
import ResetPasswordForm from '../../components/auth/ResetPasswordForm';

function ResetInner() {
  const params = useSearchParams();
  const token = params?.get('token') || '';
  return (
    <main className="auth-page">
      <div className="auth-card">
        <h1>Reset password</h1>
        <ResetPasswordForm token={token} />
      </div>
    </main>
  );
}

export default function ResetPasswordPage() {
  return (
    <React.Suspense fallback={<div className="page-loading">Loading...</div>}>
      <ResetInner />
    </React.Suspense>
  );
}