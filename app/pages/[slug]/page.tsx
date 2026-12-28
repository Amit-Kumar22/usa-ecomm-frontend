import type { Metadata } from 'next';
import { cache } from 'react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import StoreHeader from '../../../components/layout/StoreHeader';
import MarkdownRenderer from '../../../components/common/MarkdownRenderer';
import { metaDescription, pageMetadata } from '../../../lib/seo';
import { normalizePageBody } from '../../../lib/pageBody';
import { sortPagesBySupportedOrder } from '../../../types/page.types';
import {
  getPublicPageBySlug,
  getPublicPages,
} from '../../../services/public/public-store.service';
import type {
  PublicPageDetail,
  PublicPageSummary,
} from '../../../types/store.types';

export const dynamic = 'force-dynamic';

const getCachedPublicPage = cache((slug: string) => getPublicPageBySlug(slug));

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
        title: 'Page Not Found | Bihar Basket',
        robots: { index: false, follow: false },
      };
    }

    return pageMetadata({
      title: page.seoTitle?.trim() || `${page.title} | Bihar Basket`,
      description: metaDescription(page.seoDescription, page.body),
      path: `/pages/${encodeURIComponent(page.slug || params.slug)}`,
      article: { publishedTime: page.publishedAt, modifiedTime: page.updatedAt },
    });
  } catch (error) {
    if (getErrorStatus(error) === 404) {
      return {
        title: 'Page Not Found | Bihar Basket',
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

  const [pagesResult] = await Promise.allSettled([getPublicPages()]);

  const publishedPages: PublicPageSummary[] =
    pagesResult.status === 'fulfilled'
      ? sortPagesBySupportedOrder(pagesResult.value.filter((p) => p.exists === true && p.published === true))
      : [];
  const lastUpdated = formatDate(page.updatedAt || page.publishedAt);
  const formattedBody = normalizePageBody(page.body);

  return (
    <main className="policy-page">
      <StoreHeader showSubNav />

      <section className="wrap policy-shell">
        <aside className="policy-sidebar" aria-label="Published information pages">
          <nav className="policy-side-links">
            <span className="policy-sidebar-title">About us</span>
            {publishedPages.map((publishedPage) => (
              <Link
                key={publishedPage.slug}
                href={`/pages/${encodeURIComponent(publishedPage.slug)}`}
                className={publishedPage.slug === page.slug ? 'active' : undefined}
                aria-current={publishedPage.slug === page.slug ? 'page' : undefined}
              >
                {publishedPage.title}
              </Link>
            ))}
            {pagesResult.status === 'rejected' && (
              <span className="policy-side-message">
                Other pages are temporarily unavailable.
              </span>
            )}
          </nav>
        </aside>

        <article className="policy-article">
          <header className="policy-header">
            <h1>{page.title}</h1>
            {lastUpdated && (
              <div className="policy-meta">
                <span>Last updated {lastUpdated}</span>
              </div>
            )}
          </header>

          {formattedBody.trim() ? (
            <MarkdownRenderer content={formattedBody} />
          ) : null}
        </article>
      </section>

    </main>
  );
}
