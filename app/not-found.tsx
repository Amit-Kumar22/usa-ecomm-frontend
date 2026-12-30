import type { Metadata } from 'next';
import PageNotFound from '../components/common/PageNotFound';

export const metadata: Metadata = { title: 'Page Not Found | SanskarVirasat' };

export default function NotFound() {
  return <PageNotFound />;
}
