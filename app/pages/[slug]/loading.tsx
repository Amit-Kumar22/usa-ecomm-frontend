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
                style={{ width: '100%', maxWidth: 188, height: 34, marginBottom: 6, borderRadius: 6 }}
              />
            ))}
          </div>
        </aside>
        <div className="policy-article">
          <div className="skeleton" style={{ width: '44%', height: 34, borderRadius: 6, marginBottom: 10 }} />
          <div className="skeleton" style={{ width: 150, height: 14, borderRadius: 6, marginBottom: 32 }} />
          <div className="skeleton" style={{ width: '34%', height: 22, borderRadius: 6, marginBottom: 14 }} />
          <div className="skeleton" style={{ width: '100%', height: 15, borderRadius: 6, marginBottom: 10 }} />
          <div className="skeleton" style={{ width: '94%', height: 15, borderRadius: 6, marginBottom: 26 }} />
          <div className="skeleton" style={{ width: '30%', height: 22, borderRadius: 6, marginBottom: 14 }} />
          <div className="skeleton" style={{ width: '100%', height: 15, borderRadius: 6, marginBottom: 10 }} />
          <div className="skeleton" style={{ width: '88%', height: 15, borderRadius: 6 }} />
        </div>
      </section>
    </main>
  );
}
