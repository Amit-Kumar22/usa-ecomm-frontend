'use client';

import React, { useRef, useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import type { ApiError } from '../../lib/api';
import type { AuthSession } from '../../types/auth.types';

export default function LoginForm({
  onSuccess,
  redirectTo,
}: {
  onSuccess?: (session?: AuthSession | null) => void;
  /** Same-site path to return to after signing in. */
  redirectTo?: string | null;
}) {
  const { login } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const submittingRef = useRef(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submittingRef.current || loading) return;
    setError('');
    if (!email || !password) { setError('Email and password are required'); return; }
    submittingRef.current = true;
    setLoading(true);
    try {
      const session = await login({ email: email.trim(), password }, { redirectTo });
      onSuccess?.(session);
    } catch (err) {
      const e2 = err as ApiError;
      if (e2.status === 423) setError('Too many attempts. Try again in 15 minutes.');
      else if (e2.status === 429) setError('Too many attempts. Please wait a moment and try again.');
      else if (e2.status === 401) setError('Invalid email or password.');
      else setError(e2?.message || 'Unable to sign in. Please try again.');
    } finally {
      setLoading(false);
      submittingRef.current = false;
    }
  };

  return (
    <form className="auth-form" onSubmit={handleSubmit}>
      <label>Email
        <input type="email" autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} required />
      </label>
      <label>Password
        <div className="pw-wrap">
          <input type={show ? 'text' : 'password'} autoComplete="current-password" value={password} onChange={e => setPassword(e.target.value)} required />
          <button type="button" onClick={() => setShow(s => !s)} aria-label="Toggle password">{show ? <EyeOff size={16} /> : <Eye size={16} />}</button>
        </div>
      </label>
      {error && <div className="auth-error" role="alert">{error}</div>}
      <a className="auth-link" href="/forgot-password">Forgot password?</a>
      <button className="btn primary" type="submit" disabled={loading}>{loading ? 'Signing in...' : 'Sign in'}</button>
    </form>
  );
}
