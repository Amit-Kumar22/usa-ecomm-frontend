import Link from 'next/link';
import { Home } from 'lucide-react';
import StoreHeader from '../layout/StoreHeader';
import GoBackButton from './GoBackButton';

interface Props {
  /** Nearby pages that do exist, e.g. the current sales for an ended sale. */
  links?: { href: string; label: string }[];
  title?: string;
  text?: string;
  /** The main button; the homepage by default. */
  primary?: { href: string; label: string };
  /** False where the route's layout already shows the header. */
  showHeader?: boolean;
}

/** The storefront's one 404 screen: every unknown or unavailable page renders this. */
export default function PageNotFound({
  links = [],
  title = 'Oops! Page Not Found',
  text = "The page you're looking for might have been moved, deleted, or doesn't exist.",
  primary,
  showHeader = true,
}: Props) {
  return (
    <main className="nf-page">
      {showHeader && <StoreHeader showSubNav />}
      <section className="nf" aria-labelledby="nf-title">
        {/* The zero is an empty plate. */}
        <svg className="nf-art" viewBox="0 0 400 176" role="img" aria-label="404">
          <defs>
            <linearGradient id="nf-digit" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#4D9C72" />
              <stop offset="1" stopColor="#123D2B" />
            </linearGradient>
          </defs>
          <ellipse cx="200" cy="164" rx="150" ry="7" fill="#123D2B" opacity=".08" />
          <g fill="url(#nf-digit)">
            <path id="nf-four" fillRule="evenodd" d="M74 26h26a6 6 0 0 1 6 6v66h11a6 6 0 0 1 6 6v14a6 6 0 0 1-6 6h-11v20a6 6 0 0 1-6 6H84a6 6 0 0 1-6-6v-20H27a6 6 0 0 1-6-6v-15a8 8 0 0 1 1.4-4.5l46-69.700A7 7 0 0 1 74 26Zm4 38L55 98h23Z" />
            <use href="#nf-four" x="256" />
          </g>
          <g className="nf-plate">
            <circle cx="200" cy="88" r="64" fill="#123D2B" />
            <circle cx="200" cy="88" r="58" fill="#4D9C72" />
            <circle cx="200" cy="88" r="52" fill="none" stroke="#F8F5EC" strokeWidth="2" strokeDasharray="2 8" strokeLinecap="round" />
            <circle cx="200" cy="88" r="45" fill="#FFFFFF" />
            <circle cx="200" cy="88" r="36" fill="#F8F5EC" />
            <g fill="#123D2B">
              <circle cx="188" cy="82" r="3.6" />
              <circle cx="212" cy="82" r="3.6" />
            </g>
            <path d="M188 102q12-10 24 0" fill="none" stroke="#123D2B" strokeWidth="3.6" strokeLinecap="round" />
          </g>
          <g className="nf-leaf" fill="#4D9C72">
            <path d="M136 22c14-10 24-6 28-2-6 9-18 12-28 2Z" />
          </g>
          <g className="nf-leaf is-late" fill="#4D9C72" opacity=".7">
            <path d="M240 158c10-10 21-9 26-6-4 9-15 14-26 6Z" />
          </g>
        </svg>

        <h1 id="nf-title">{title}</h1>
        <p className="nf-text">{text}</p>

        <div className="nf-actions">
          {primary
            ? <Link className="nf-btn is-primary" href={primary.href}>{primary.label}</Link>
            : <Link className="nf-btn is-primary" href="/"><Home size={17} aria-hidden="true" /> Go to Homepage</Link>}
          <GoBackButton className="nf-btn" />
        </div>

        {links.length > 0 && (
          <nav className="nf-links" aria-label="Helpful links">
            {links.map((link) => <Link key={link.href} href={link.href}>{link.label}</Link>)}
          </nav>
        )}
      </section>
    </main>
  );
}
