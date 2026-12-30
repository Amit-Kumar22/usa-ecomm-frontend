import type { Metadata } from 'next';
import { cache } from 'react';
import { notFound } from 'next/navigation';
import ContactPage from '../../../components/info-pages/ContactPage';
import FaqPage from '../../../components/info-pages/FaqPage';
import type { InfoPageProps } from '../../../components/info-pages/InfoPageShell';
import PolicyPage from '../../../components/info-pages/PolicyPage';
import ReturnsPage from '../../../components/info-pages/ReturnsPage';
import SizeGuidePage from '../../../components/info-pages/SizeGuidePage';
import { metaDescription, pageMetadata } from '../../../lib/seo';
import { pageSlugKey } from '../../../types/page.types';
import { getPublicPageBySlug } from '../../../services/public/public-store.service';
import type { PublicPageDetail } from '../../../types/store.types';

export const dynamic = 'force-dynamic';

const getCachedPublicPage = cache((slug: string) => getPublicPageBySlug(slug));

/** Pages with a layout of their own; every other page uses PolicyPage. */
const LAYOUTS: Record<string, React.ComponentType<InfoPageProps>> = {
  faq: FaqPage,
  'size-guide': SizeGuidePage,
  'returns-and-exchanges': ReturnsPage,
  contact: ContactPage,
};

function formatDate(iso?: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function getErrorStatus(error: unknown): number | undefined {
  if (error && typeof error === 'object' && 'status' in error && typeof error.status === 'number') {
    return error.status;
  }
  return undefined;
}

export async function generateMetadata({ params }: { params: { slug: string } }): Promise<Metadata> {
  try {
    const page = await getCachedPublicPage(params.slug);
    if (!page || page.published !== true) {
      return {
        title: 'Page Not Found | SanskarVirasat',
        robots: { index: false, follow: false },
      };
    }

    return pageMetadata({
      title: page.seoTitle?.trim() || `${page.title} | SanskarVirasat`,
      description: metaDescription(page.seoDescription, page.body),
      path: `/pages/${encodeURIComponent(page.slug || params.slug)}`,
      article: { publishedTime: page.publishedAt, modifiedTime: page.updatedAt },
    });
  } catch (error) {
    if (getErrorStatus(error) === 404) {
      return {
        title: 'Page Not Found | SanskarVirasat',
        robots: { index: false, follow: false },
      };
    }
    throw error;
  }
}

export default async function DynamicStorePage({ params }: { params: { slug: string } }) {
  let page: PublicPageDetail | null = null;
  try {
    page = await getCachedPublicPage(params.slug);
  } catch (error) {
    if (getErrorStatus(error) !== 404) throw error;
  }

  if (!page || page.published !== true) {
    notFound();
  }

  const Layout = LAYOUTS[pageSlugKey(page.slug || params.slug)] ?? PolicyPage;
  return (
    <Layout
      title={page.title}
      body={page.body ?? ''}
      lastUpdated={formatDate(page.updatedAt || page.publishedAt)}
      slug={page.slug}
    />
  );
}
