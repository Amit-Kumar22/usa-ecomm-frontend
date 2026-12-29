import OpenAtTop from '../../../components/common/OpenAtTop';
import StoreHeader from '../../../components/layout/StoreHeader';
import { ProductSkeleton } from '../../../components/catalog/ProductGrid';

export default function SaleLoading() {
  return (
    <main className="sales-page sale-detail-page" aria-busy="true">
      <OpenAtTop loading />
      <StoreHeader showSubNav />
      <section className="wrap sales-page-body">
        <div className="sale-hero has-banner">
          <div className="skeleton sale-hero-banner" />
          <div className="sale-hero-text">
            <div className="skeleton" style={{ width: '75%', height: 24 }} />
            <div className="skeleton" style={{ width: '90%', height: 14 }} />
          </div>
          <div className="sale-hero-side"><div className="skeleton" style={{ width: 180, height: 60 }} /></div>
        </div>
        <div className="sales-group">
          <div className="product-grid sale-product-grid">
            {[0, 1, 2, 3].map((i) => <ProductSkeleton key={i} />)}
          </div>
        </div>
      </section>
    </main>
  );
}
