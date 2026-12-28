import { publicSeoService } from '../../services/public/public-seo.service';

// Never built ahead of time: a sitemap must not be frozen at deploy.
export const dynamic = 'force-dynamic';

/** The backend's sitemap, served from the storefront's own domain. */
export async function GET(): Promise<Response> {
  try {
    const xml = await publicSeoService.getSitemapXml();
    return new Response(xml, {
      headers: {
        'Content-Type': 'application/xml; charset=utf-8',
        // The CDN may reuse it for 10 minutes, so new products appear soon without a call per visit.
        'Cache-Control': 'public, max-age=0, s-maxage=600, stale-while-revalidate=3600',
      },
    });
  } catch (cause) {
    console.error('sitemap.xml:', cause instanceof Error ? cause.message : 'request failed');
    return new Response('The sitemap is temporarily unavailable.', {
      status: 503,
      headers: {
        'Content-Type': 'text/plain; charset=utf-8',
        'Cache-Control': 'no-store',
        'Retry-After': '300',
      },
    });
  }
}
