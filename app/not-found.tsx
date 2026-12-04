import Link from 'next/link';
import StoreHeader from '../components/layout/StoreHeader';

export default function NotFound() {
  return (
    <main>
      <StoreHeader showSubNav />
      <div className="wrap page-loading">
        <h1>Page not found</h1>
        <p>The page you are looking for does not exist or has moved.</p>
        <div className="btn-row" style={{ justifyContent: 'center' }}>
          <Link className="btn primary" href="/">Back to home</Link>
          <Link className="btn ghost" href="/shop">Browse products</Link>
        </div>
      </div>
    </main>
  );
}
