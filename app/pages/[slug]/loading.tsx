export default function DynamicPageLoading() {
  return (
    <main className="policy-page info-page" aria-busy="true">
      <div className="info-wrap">
        <div className="info-head">
          <div className="skeleton" style={{ width: 230, maxWidth: '70%', height: 38, borderRadius: 6 }} />
        </div>
        <div className="skeleton" style={{ width: '62%', height: 16, borderRadius: 6, marginBottom: 26 }} />
        <div className="skeleton" style={{ width: '100%', height: 220, borderRadius: 12 }} />
      </div>
    </main>
  );
}
