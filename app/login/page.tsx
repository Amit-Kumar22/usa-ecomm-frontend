'use client';

import { useEffect, useState } from 'react';
import AuthShell from '../../components/auth/AuthShell';
import styles from '../../components/auth/AuthShell.module.css';
import GoogleSignInButton from '../../components/auth/GoogleSignInButton';
import LoginForm from '../../components/auth/LoginForm';
import { safeRedirectPath } from '../../lib/safeRedirect';

/** The only sign-in page. The account's role decides where it leads. */
export default function LoginPage() {
  // ?redirect=/products/x returns the user there after signing in.
  const [redirectTo, setRedirectTo] = useState<string | null>(null);
  useEffect(() => {
    setRedirectTo(safeRedirectPath(new URLSearchParams(window.location.search).get('redirect')));
  }, []);

  return (
    <AuthShell
      active="login"
      title="Sign in"
      heading="Home food from Bihar, one sign-in away"
      description="Track orders, save addresses, get back-in-stock alerts and review what you loved."
      note="Your cart stays with you when you sign in."
    >
      <GoogleSignInButton redirectTo={redirectTo} />
      <div className={styles.divider}>or with email</div>
      <LoginForm redirectTo={redirectTo} />
    </AuthShell>
  );
}
