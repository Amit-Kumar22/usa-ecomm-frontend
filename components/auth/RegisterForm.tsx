'use client';

import React, { useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useRouter } from 'next/navigation';
import type { ApiError } from '../../lib/api';

const emailRe = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const phoneRe = /^\+[1-9]\d{1,14}$/;
const countryCodes = [
  { code: '+1', label: 'United States / Canada (+1)' },
  { code: '+91', label: 'India (+91)' },
  { code: '+44', label: 'United Kingdom (+44)' },
  { code: '+61', label: 'Australia (+61)' },
];

function toE164Phone(phone: string, countryCode: string): string {
  const trimmed = phone.trim();
  if (trimmed.startsWith('+')) return `+${trimmed.slice(1).replace(/\D/g, '')}`;
  return `${countryCode}${trimmed.replace(/\D/g, '')}`;
}

export function validatePassword(pw: string): string | null {
  if (pw.length < 10) return 'Password must be at least 10 characters';
  if (pw.length > 64) return 'Password must be no more than 64 characters';
  if (!/[A-Z]/.test(pw)) return 'Add at least one uppercase letter';
  if (!/[a-z]/.test(pw)) return 'Add at least one lowercase letter';
  if (!/[0-9]/.test(pw)) return 'Add at least one number';
  if (!/[^A-Za-z0-9]/.test(pw)) return 'Add at least one special character';
  return null;
}

function getRegistrationError(error: unknown): string {
  if (!(error instanceof Error)) return 'Registration failed';

  const data = (error as ApiError).data;
  if (data && typeof data === 'object' && 'fieldErrors' in data && Array.isArray(data.fieldErrors)) {
    const messages = data.fieldErrors
      .filter((fieldError): fieldError is { field: string; message: string } =>
        typeof fieldError === 'object' &&
        fieldError !== null &&
        'field' in fieldError &&
        typeof fieldError.field === 'string' &&
        'message' in fieldError &&
        typeof fieldError.message === 'string',
      )
      .map(({ field, message }) => `${field}: ${message}`);
    if (messages.length) return messages.join(' ');
  }

  return error.message || 'Registration failed';
}

export default function RegisterForm({ onSuccess }: { onSuccess?: () => void }) {
  const { register } = useAuth();
  const router = useRouter();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [phoneCountryCode, setPhoneCountryCode] = useState('+1');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [marketingOptIn, setMarketingOptIn] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!fullName.trim()) { setError('Full name is required'); return; }
    if (!emailRe.test(email.trim())) { setError('Enter a valid email address'); return; }
    const e164Phone = toE164Phone(phone, phoneCountryCode);
    if (!phoneRe.test(e164Phone)) { setError('Enter a valid phone number with country code'); return; }
    const pwErr = validatePassword(password);
    if (pwErr) { setError(pwErr); return; }
    setLoading(true);
    try {
      await register({ fullName: fullName.trim(), email: email.trim(), phone: e164Phone, password, marketingOptIn });
      onSuccess?.();
      router.push(`/verify-email?email=${encodeURIComponent(email.trim())}`);
    } catch (err: unknown) {
      setError(getRegistrationError(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <form className="auth-form" onSubmit={handleSubmit}>
      <label>Full name<input value={fullName} onChange={e => setFullName(e.target.value)} autoComplete="name" required /></label>
      <label>Email<input type="email" value={email} onChange={e => setEmail(e.target.value)} autoComplete="email" required /></label>
      <label>Phone
        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) 2fr', gap: 8 }}>
          <select
            aria-label="Phone country calling code"
            value={phoneCountryCode}
            onChange={e => setPhoneCountryCode(e.target.value)}
            style={{ border: '1px solid var(--line)', borderRadius: 12, padding: '12px 8px', background: '#fff' }}
          >
            {countryCodes.map(({ code, label }) => <option key={code} value={code}>{code}</option>)}
          </select>
          <input type="tel" value={phone} onChange={e => setPhone(e.target.value)} placeholder="4155550123" autoComplete="tel-national" required maxLength={20} />
        </div>
      </label>
      <label>Password
        <div className="pw-wrap">
          <input type={show ? 'text' : 'password'} value={password} onChange={e => setPassword(e.target.value)} autoComplete="new-password" minLength={10} maxLength={64} required />
          <button type="button" onClick={() => setShow(s => !s)} aria-label="Toggle password">{show ? <EyeOff size={16} /> : <Eye size={16} />}</button>
        </div>
        <small className="field-hint">10-64 characters with uppercase, lowercase, number &amp; symbol. Select your phone country code.</small>
      </label>
      <label className="checkbox"><input type="checkbox" checked={marketingOptIn} onChange={e => setMarketingOptIn(e.target.checked)} /> Receive marketing emails</label>
      {error && <div className="auth-error">{error}</div>}
      <button className="btn primary" type="submit" disabled={loading}>{loading ? 'Creating...' : 'Create Account'}</button>
    </form>
  );
}