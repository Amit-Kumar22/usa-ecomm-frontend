import StoreHeader from '../../../components/layout/StoreHeader';

export default function DynamicPageLoading() {
  return (
    <main className="policy-page">
      <StoreHeader showSubNav />
      <section className="wrap policy-shell">
        <aside className="policy-sidebar" aria-hidden="true">
          <div className="policy-side-links">
            {[0, 1, 2, 3].map((item) => (
              <div
                key={item}
                className="skeleton"
                style={{ width: '100%', maxWidth: 126, height: 20, marginBottom: 4, borderRadius: 6 }}
              />
            ))}
          </div>
        </aside>
        <div className="policy-article">
          <div className="skeleton" style={{ width: '44%', height: 26, borderRadius: 6, marginBottom: 8 }} />
          <div className="skeleton" style={{ width: 130, height: 12, borderRadius: 6, marginBottom: 24 }} />
          <div className="skeleton" style={{ width: '34%', height: 16, borderRadius: 6, marginBottom: 10 }} />
          <div className="skeleton" style={{ width: '100%', height: 12, borderRadius: 6, marginBottom: 8 }} />
          <div className="skeleton" style={{ width: '94%', height: 12, borderRadius: 6, marginBottom: 18 }} />
          <div className="skeleton" style={{ width: '30%', height: 16, borderRadius: 6, marginBottom: 10 }} />
          <div className="skeleton" style={{ width: '100%', height: 12, borderRadius: 6, marginBottom: 8 }} />
          <div className="skeleton" style={{ width: '88%', height: 12, borderRadius: 6 }} />
        </div>
      </section>
    </main>
  );
}
