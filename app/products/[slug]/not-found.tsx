import Link from 'next/link';
import StoreHeader from '../../../components/layout/StoreHeader';

export default function ProductNotFound() {
  return (
    <main>
      <StoreHeader showSubNav />
      <div className="wrap page-loading">
        <h1>Product not found</h1>
        <p>The product you are looking for does not exist or is no longer available.</p>
        <div className="btn-row" style={{ justifyContent: 'center' }}>
          <Link className="btn primary" href="/shop">Continue shopping</Link>
          <Link className="btn ghost" href="/categories">Browse categories</Link>
        </div>
      </div>
    </main>
  );
}
