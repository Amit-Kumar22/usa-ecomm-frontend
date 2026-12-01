'use client';

import React from 'react';
import OTPVerification from '../../components/auth/OTPVerification';

export default function VerifyEmailPage() {
  return (
    <main className="auth-page">
      <div className="auth-card">
        <h1>Verify your email</h1>
        <React.Suspense fallback={<div className="page-loading">Loading...</div>}>
          <OTPVerification />
        </React.Suspense>
      </div>
    </main>
  );
}