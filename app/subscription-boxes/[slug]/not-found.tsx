import PageNotFound from '../../../components/common/PageNotFound';

export default function PlanNotFound() {
  return <PageNotFound links={[{ href: '/subscription-boxes', label: 'Subscription plans' }, { href: '/shop', label: 'Browse products' }]} />;
}
