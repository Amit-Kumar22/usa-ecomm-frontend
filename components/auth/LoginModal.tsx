'use client';

import React from 'react';
import { X } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import LoginForm from './LoginForm';
import RegisterForm from './RegisterForm';

export default function LoginModal() {
  const { authModalOpen, closeAuthModal } = useAuth();
  const [mode, setMode] = React.useState<'login' | 'register'>('login');

  React.useEffect(() => {
    if (!authModalOpen) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') closeAuthModal(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [authModalOpen, closeAuthModal]);

  if (!authModalOpen) return null;
  return (
    <div className="auth-modal-backdrop" onClick={closeAuthModal}>
      <div className="auth-modal" role="dialog" aria-modal="true" aria-label="Sign in to continue" onClick={(e) => e.stopPropagation()} >
        <button className="auth-modal-close" onClick={closeAuthModal} aria-label="Close"><X size={18} /></button>
        <div className="auth-modal-head">
          <span className="brand-mark small">BB</span>
          <h2>Sign in to Continue</h2>
          <p>Create an account or sign in to add products to your cart and enjoy a seamless shopping experience.</p>
        </div>
        <div className="auth-tabs">
          <button className={mode === 'login' ? 'active' : ''} onClick={() => setMode('login')}>Sign In</button>
          <button className={mode === 'register' ? 'active' : ''} onClick={() => setMode('register')}>Create Account</button>
        </div>
        {mode === 'login' ? <LoginForm onSuccess={closeAuthModal} /> : <RegisterForm onSuccess={() => setMode('login')} />}
        <button className="auth-continue" onClick={closeAuthModal}>Continue Browsing</button>
      </div>
    </div>
  );
}