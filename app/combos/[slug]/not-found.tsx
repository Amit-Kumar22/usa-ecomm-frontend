import PageNotFound from '../../../components/common/PageNotFound';

export default function ComboNotFound() {
  return <PageNotFound links={[{ href: '/combos', label: 'See combo offers' }, { href: '/products', label: 'Browse products' }]} />;
}
