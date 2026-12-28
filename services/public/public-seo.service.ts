import { unstable_cache } from 'next/cache';
import { buildUrl } from '../../lib/api';

/** Structured data is optional, so a slow answer must not hold up the product page. */
const STRUCTURED_DATA_TIMEOUT_MS = 2500;
const SITEMAP_TIMEOUT_MS = 10000;

/** Kept for 10 minutes, as the API's own Cache-Control says. Throws on any bad answer, so only good ones are kept. */
const loadProductStructuredData = unstable_cache(
  async (slug: string): Promise<string> => {
    const res = await fetch(buildUrl(`/api/v1/public/seo/products/${encodeURIComponent(slug)}/structured-data`), {
      cache: 'no-store',
      signal: AbortSignal.timeout(STRUCTURED_DATA_TIMEOUT_MS),
    });
    if (!res.ok) throw new Error(`Structured data API answered ${res.status}.`);
    const text = await res.text();
    const data: unknown = JSON.parse(text);
    if (!data || typeof data !== 'object') throw new Error('Structured data API did not return an object.');
    return text;
  },
  ['product-structured-data'],
  { revalidate: 600 },
);

/** The backend's SEO endpoints (Swagger tag SEO). Server only; both are public. */
export const publicSeoService = {
  /**
   * GET /public/seo/products/{slug}/structured-data — the JSON-LD text exactly as sent, or null
   * when there is none.
   */
  async getProductStructuredData(slug: string): Promise<string | null> {
    try {
      return await loadProductStructuredData(slug);
    } catch {
      return null;
    }
  },

  /** GET /public/seo/sitemap.xml — the XML exactly as sent. Throws when it is not a usable sitemap. */
  async getSitemapXml(): Promise<string> {
    const res = await fetch(buildUrl('/api/v1/public/seo/sitemap.xml'), {
      cache: 'no-store',
      signal: AbortSignal.timeout(SITEMAP_TIMEOUT_MS),
    });
    if (!res.ok) throw new Error(`Sitemap API answered ${res.status}.`);
    const xml = await res.text();
    if (!/^\s*<(\?xml|urlset|sitemapindex)/.test(xml) || !/<\/(urlset|sitemapindex)>\s*$/.test(xml)) {
      throw new Error('Sitemap API did not return a complete sitemap.');
    }
    return xml;
  },
};
