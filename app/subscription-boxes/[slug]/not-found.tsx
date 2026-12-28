import Link from 'next/link';
import StoreHeader from '../../../components/layout/StoreHeader';

export default function PlanNotFound() {
  return (
    <main className="sbx-page">
      <StoreHeader showSubNav />
      <div className="wrap page-loading">
        <p className="eyebrow">404</p>
        <h1>Subscription box not available</h1>
        <p>This plan does not exist or is not being offered right now.</p>
        <div className="btn-row" style={{ justifyContent: 'center', flexWrap: 'wrap' }}>
          <Link className="btn primary" href="/subscription-boxes">Back to Subscription Plans</Link>
          <Link className="btn ghost" href="/shop">Browse products</Link>
        </div>
      </div>
    </main>
  );
}
