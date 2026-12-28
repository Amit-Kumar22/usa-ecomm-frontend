import type { Metadata } from 'next';
import Link from 'next/link';
import StoreHeader from '../../components/layout/StoreHeader';
import RecentlyViewedList from '../../components/recently-viewed/RecentlyViewedList';
import { SITE_NAME } from '../../lib/seo';

export const metadata: Metadata = {
  title: `Recently Viewed | ${SITE_NAME}`,
  // Every visitor sees their own list, so there is nothing for search engines here.
  robots: { index: false, follow: true },
};

export default function RecentlyViewedPage() {
  return (
    <main className="recently-viewed-page">
      <StoreHeader showSubNav />
      <nav className="wrap catalog-breadcrumbs" aria-label="Breadcrumb">
        <Link href="/">Home</Link>
        <span className="crumb-sep">/</span>
        <span aria-current="page">Recently Viewed</span>
      </nav>
      {/* The compact cards are styled for the product page. */}
      <div className="wrap product-page">
        <RecentlyViewedList />
      </div>
    </main>
  );
}
