import OpenAtTop from '../../../components/common/OpenAtTop';
import StoreHeader from '../../../components/layout/StoreHeader';

export default function PlanLoading() {
  return (
    <main className="sbx-page" aria-busy="true">
      <OpenAtTop loading />
      <StoreHeader showSubNav />
      <div className="wrap sbx-page-body">
        <div className="sbx-hero">
          <div className="sbx-hero-media skeleton" />
          <div className="sbx-hero-info">
            {[['40%', 11], ['70%', 25], ['100%', 34], ['30%', 20], ['40%', 24], ['45%', 38]].map(([width, height], i) => (
              <span key={i} className="skeleton" style={{ width, height }} />
            ))}
          </div>
        </div>
      </div>
    </main>
  );
}
