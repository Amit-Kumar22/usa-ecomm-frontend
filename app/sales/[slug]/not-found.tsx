import Link from 'next/link';
import StoreHeader from '../../../components/layout/StoreHeader';

export default function SaleNotFound() {
  return (
    <main className="sales-page">
      <StoreHeader showSubNav />
      <div className="wrap page-loading">
        <p className="eyebrow">404</p>
        <h1>Sale not found</h1>
        <p>This sale does not exist or has already ended.</p>
        <div className="btn-row" style={{ justifyContent: 'center', flexWrap: 'wrap' }}>
          <Link className="btn primary" href="/sales">See current sales</Link>
          <Link className="btn ghost" href="/shop">Browse products</Link>
        </div>
      </div>
    </main>
  );
}
