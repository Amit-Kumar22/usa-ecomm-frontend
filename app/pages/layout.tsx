import StoreHeader from '../../components/layout/StoreHeader';
import PageTabs from '../../components/info-pages/PageTabs';
import { getPublicPages } from '../../services/public/public-store.service';
import { sortPagesBySupportedOrder } from '../../types/page.types';
import type { PublicPageSummary } from '../../types/store.types';

/** The header and tabs stay mounted while moving between the information pages. */
export default async function InfoPagesLayout({ children }: { children: React.ReactNode }) {
  let pages: PublicPageSummary[] = [];
  let failed = false;
  try {
    pages = sortPagesBySupportedOrder((await getPublicPages()).filter((page) => page.exists === true && page.published === true));
  } catch {
    failed = true;
  }
  return (
    <div className="info-area">
      <div className="policy-page info-area-header"><StoreHeader showSubNav /></div>
      <PageTabs pages={pages} failed={failed} />
      {children}
    </div>
  );
}
