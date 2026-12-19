import React from 'react';
import Link from 'next/link';
import { brandFontVariables } from '../../lib/brandFonts';
import styles from './AuthShell.module.css';

interface AuthShellProps {
  active: 'login' | 'register';
  /** Page heading for screen readers; the tabs show it visually. */
  title: string;
  heading: React.ReactNode;
  description: string;
  note: string;
  children: React.ReactNode;
}

/** Two-panel layout shared by the sign-in and create-account tabs. */
export default function AuthShell({ active, title, heading, description, note, children }: AuthShellProps) {
  const tab = (name: AuthShellProps['active'], href: string, label: string) => (
    active === name
      ? <span className={styles.activeTab} aria-current="page">{label}</span>
      : <Link href={href}>{label}</Link>
  );

  return (
    <main className={`${styles.page} ${brandFontVariables}`}>
      <section className={styles.promo}>
        <Link href="/" className={styles.brand} aria-label="Bihari Bazaar home">
          <img src="/logo.jpeg" alt="" />
          <span>
            <strong>Bihari Bazaar</strong>
            <small lang="hi">माँ के हाथ का स्वाद</small>
          </span>
        </Link>
        <div className={styles.welcome}>
          <span className={styles.greeting} lang="hi">पधारो, स्वागत है</span>
          <h2>{heading}</h2>
          <p>{description}</p>
        </div>
        <p className={styles.note}>{note}</p>
      </section>
      <section className={styles.panel}>
        <div className={styles.card}>
          <h1 className={styles.srOnly}>{title}</h1>
          <nav className={styles.tabs} aria-label="Account options">
            {tab('login', '/login', 'Sign in')}
            {tab('register', '/register', 'Create account')}
          </nav>
          {children}
        </div>
      </section>
    </main>
  );
}
