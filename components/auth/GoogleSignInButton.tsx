'use client';

import React, { useEffect, useRef, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import type { ApiError } from '../../lib/api';
import styles from './AuthShell.module.css';

const CLIENT_ID = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID?.trim();
const SCRIPT_SRC = 'https://accounts.google.com/gsi/client';
const UNAVAILABLE = 'Google sign-in is not available right now. Please use your email.';

interface GoogleIdentity {
  initialize(config: { client_id: string; callback: (response: { credential?: string }) => void }): void;
  renderButton(parent: HTMLElement, options: { type: 'standard'; size: 'large'; width: number }): void;
}

let scriptPromise: Promise<GoogleIdentity> | null = null;

function loadGoogleIdentity(): Promise<GoogleIdentity> {
  if (!scriptPromise) {
    scriptPromise = new Promise<GoogleIdentity>((resolve, reject) => {
      const script = document.createElement('script');
      script.src = SCRIPT_SRC;
      script.async = true;
      script.onload = () => {
        const id = (window as { google?: { accounts?: { id?: GoogleIdentity } } }).google?.accounts?.id;
        if (id) resolve(id);
        else reject(new Error(UNAVAILABLE));
      };
      script.onerror = () => reject(new Error(UNAVAILABLE));
      document.head.appendChild(script);
    }).catch((error) => {
      scriptPromise = null;
      throw error;
    });
  }
  return scriptPromise;
}

function googleErrorMessage(error: ApiError): string {
  // fetch rejects with a TypeError when the network is down.
  if (error instanceof TypeError) return 'Unable to connect. Check your internet connection and try again.';
  switch (error.status) {
    case 401: return 'Your Google sign-in could not be verified or has expired. Please try again.';
    case 403: return error.message || 'This account has been blocked. Please contact support.';
    case 409: return error.message || 'This email is already linked to a different Google account. Please sign in with your email and password.';
    case 502:
    case 503: return UNAVAILABLE;
  }
  if (error.status && error.status >= 500) return 'Something went wrong on our side. Please try again in a moment.';
  return error.message || 'Unable to sign in with Google. Please try again.';
}

export default function GoogleSignInButton({ redirectTo }: { redirectTo?: string | null }) {
  const { googleLogin } = useAuth();
  const overlayRef = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);
  const [message, setMessage] = useState('');

  const busy = useRef(false);

  // Google keeps the first callback it is given, so it always calls the latest one through a ref.
  const onCredential = useRef<(idToken?: string) => Promise<void>>(async () => {});
  onCredential.current = async (idToken) => {
    if (busy.current) return;
    setMessage('');
    if (!idToken) { setMessage('Google sign-in did not complete. Please try again.'); return; }
    busy.current = true;
    try {
      await googleLogin(idToken, { redirectTo });
    } catch (err) {
      setMessage(googleErrorMessage(err as ApiError));
    } finally {
      busy.current = false;
    }
  };

  useEffect(() => {
    if (!CLIENT_ID) {
      if (process.env.NODE_ENV !== 'production') {
        console.warn('Google sign-in is off: set NEXT_PUBLIC_GOOGLE_CLIENT_ID and restart the dev server.');
      }
      return;
    }
    let cancelled = false;
    loadGoogleIdentity()
      .then((google) => {
        const overlay = overlayRef.current;
        if (cancelled || !overlay) return;
        google.initialize({
          client_id: CLIENT_ID,
          callback: (response) => { void onCredential.current(response.credential); },
        });
        overlay.replaceChildren();
        google.renderButton(overlay, { type: 'standard', size: 'large', width: Math.min(400, overlay.parentElement?.clientWidth || 360) });
        setReady(true);
      })
      .catch(() => { /* The button below explains that Google is unavailable. */ });
    return () => { cancelled = true; };
  }, []);

  return (
    <>
      <div className={styles.google}>
        <button
          type="button"
          className={styles.googleButton}
          tabIndex={ready ? -1 : undefined}
          aria-hidden={ready || undefined}
          onClick={() => setMessage(UNAVAILABLE)}
        >
          <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
            <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
            <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
            <path fill="#FBBC05" d="M10.53 28.59a14.5 14.5 0 0 1 0-9.18l-7.98-6.19a24 24 0 0 0 0 21.56l7.98-6.19z" />
            <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
          </svg>
          Continue with Google
        </button>
        <div ref={overlayRef} className={styles.googleOverlay} />
      </div>
      {message && <p className={styles.message} role="alert">{message}</p>}
    </>
  );
}
