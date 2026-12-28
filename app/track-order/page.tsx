import Link from 'next/link';
import StoreHeader from '../../components/layout/StoreHeader';
import TrackOrder from '../../components/orders/TrackOrder';
import { pageMetadata, SITE_NAME } from '../../lib/seo';

const DESCRIPTION = 'Track your parcel anytime using your order number and registered email address.';

export const metadata = pageMetadata({
  title: `Track Your Order | ${SITE_NAME}`,
  description: DESCRIPTION,
  path: '/track-order',
});

export default function TrackOrderPage() {
  return (
    <main className="policy-page">
      <StoreHeader showSubNav />
      <nav className="wrap catalog-breadcrumbs" aria-label="Breadcrumb">
        <Link href="/">Home</Link>
        <span className="crumb-sep">/</span>
        <span aria-current="page">Track Order</span>
      </nav>
      <TrackOrder description={DESCRIPTION} />
    </main>
  );
}
