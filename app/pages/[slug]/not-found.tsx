import Link from 'next/link';
import StoreHeader from '../../../components/layout/StoreHeader';

export default function DynamicPageNotFound() {
  return (
    <main className="policy-page">
      <StoreHeader showSubNav />
      <div className="wrap page-loading">
        <p className="eyebrow">404</p>
        <h1>Page not found</h1>
        <p className="muted" style={{ maxWidth: 460, margin: '8px auto 22px' }}>
          This page does not exist or has not been published yet.
        </p>
        <div className="btn-row" style={{ justifyContent: 'center' }}>
          <Link className="btn primary" href="/">Back to home</Link>
          <Link className="btn ghost" href="/shop">Browse shop</Link>
        </div>
      </div>
    </main>
  );
}
