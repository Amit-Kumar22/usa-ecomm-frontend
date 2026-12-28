import PageNotFound from '../../../components/common/PageNotFound';

export default function BlogPostNotFound() {
  return <PageNotFound links={[{ href: '/shop', label: 'Browse products' }, { href: '/categories', label: 'Browse categories' }]} />;
}
