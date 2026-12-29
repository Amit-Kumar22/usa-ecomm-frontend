import PageNotFound from '../../../components/common/PageNotFound';
import { BLOG_PATH } from '../../../lib/blog';

export default function BlogPostNotFound() {
  return (
    <PageNotFound
      title="Blog not found"
      text="This post may have been moved or is no longer available."
      primary={{ href: BLOG_PATH, label: 'Back to the blog' }}
      links={[{ href: '/shop', label: 'Browse products' }, { href: '/categories', label: 'Browse categories' }]}
    />
  );
}
