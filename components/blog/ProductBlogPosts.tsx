import ProductBlogSection from './ProductBlogSection';
import { PRODUCT_BLOG_COUNT } from './product-blog';
import { publicBlogService } from '../../services/public/public-blog.service';
import type { BlogPostPage } from '../../types/blog.types';

/** Loads the posts that use a product. Rendered inside Suspense, so the product never waits for it. */
export default async function ProductBlogPosts({ slug }: { slug: string }) {
  const initial = await publicBlogService
    .list({ product: slug, size: PRODUCT_BLOG_COUNT })
    .catch((): BlogPostPage | null => null);
  return <ProductBlogSection key={slug} slug={slug} initial={initial} />;
}
