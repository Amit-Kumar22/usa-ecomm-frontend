import type { Metadata } from 'next';
import './globals.css';
import Providers from '../components/Providers';
import { STOREFRONT_REDIRECT_SCRIPT } from '../lib/areaAccess';
import {
  getPublicPages,
  getPublicStoreInfo,
} from '../services/public/public-store.service';
import type { PublicPageSummary, PublicStoreInfo } from '../types/store.types';

export const metadata: Metadata = {
  title: 'SanskarVirasat | Authentic Flavours of Bihar',
  description: 'Premium Bihari foods delivered across the USA.',
};

export default async function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const [pagesResult, storeResult] = await Promise.allSettled([
    getPublicPages(),
    getPublicStoreInfo(),
  ]);

  const initialPages: PublicPageSummary[] | undefined =
    pagesResult.status === 'fulfilled' ? pagesResult.value : undefined;
  const initialStore: PublicStoreInfo | undefined =
    storeResult.status === 'fulfilled' ? storeResult.value : undefined;

  return (
    <html lang="en">
      <body>
        <script dangerouslySetInnerHTML={{ __html: STOREFRONT_REDIRECT_SCRIPT }} />
        <Providers initialPages={initialPages} initialStore={initialStore}>
          {children}
        </Providers>
      </body>
    </html>
  );
}
