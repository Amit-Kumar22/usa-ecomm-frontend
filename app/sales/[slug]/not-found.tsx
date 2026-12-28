import PageNotFound from '../../../components/common/PageNotFound';

export default function SaleNotFound() {
  return <PageNotFound links={[{ href: '/sales', label: 'See current sales' }, { href: '/shop', label: 'Browse products' }]} />;
}
