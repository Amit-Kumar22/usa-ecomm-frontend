import React from 'react';
import Link from 'next/link';
import styles from './AuthShell.module.css';

interface AuthShellProps {
  /** The current tab. Leave out on pages without tabs, such as setting a new password. */
  active?: 'login' | 'register';
  /** Page heading; with tabs it is for screen readers only, as the tabs show it. */
  title: string;
  heading: React.ReactNode;
  description: string;
  note: string;
  children: React.ReactNode;
}

/** Two-panel layout shared by the sign-in and create-account tabs. */
export default function AuthShell({ active, title, heading, description, note, children }: AuthShellProps) {
  const tab = (name: 'login' | 'register', href: string, label: string) => (
    active === name
      ? <span className={styles.activeTab} aria-current="page">{label}</span>
      : <Link href={href}>{label}</Link>
  );

  return (
    <main className={styles.page}>
      <section className={styles.promo}>
        <Link href="/" className={styles.brand} aria-label="SanskarVirasat home">
          <img src="/logo.jpeg" alt="" />
          <span>
            <strong>SanskarVirasat</strong>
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
          <h1 className={active ? styles.srOnly : styles.title}>{title}</h1>
          {active && (
            <nav className={styles.tabs} aria-label="Account options">
              {tab('login', '/login', 'Sign in')}
              {tab('register', '/register', 'Create account')}
            </nav>
          )}
          {children}
        </div>
      </section>
    </main>
  );
}
