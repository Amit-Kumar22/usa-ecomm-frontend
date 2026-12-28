import PageNotFound from '../../../components/common/PageNotFound';

export default function ProductNotFound() {
  return <PageNotFound links={[{ href: '/shop', label: 'Browse products' }, { href: '/categories', label: 'Browse categories' }]} />;
}
