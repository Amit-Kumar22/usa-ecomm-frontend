import './info-pages.css';

export interface InfoPageProps {
  title: string;
  body: string;
  lastUpdated: string;
  slug: string;
}

interface ShellProps extends Omit<InfoPageProps, 'body' | 'slug'> {
  variant: 'faq' | 'sizes' | 'returns' | 'contact' | 'policy';
  intro?: React.ReactNode;
  children: React.ReactNode;
}

/** The heading and width every information page shares. The header and tabs are in app/pages/layout.tsx. */
export default function InfoPageShell({ variant, title, intro, lastUpdated, children }: ShellProps) {
  return (
    <main className={`policy-page info-page is-${variant}`}>
      <article className="info-wrap">
        <header className="info-head">
          <h1>{title}</h1>
          {lastUpdated && <p className="info-updated">Last updated {lastUpdated}</p>}
          {intro && <div className="info-intro">{intro}</div>}
        </header>
        {children}
      </article>
    </main>
  );
}
