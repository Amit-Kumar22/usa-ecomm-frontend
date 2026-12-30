import type { Metadata } from 'next';
import Link from 'next/link';
import { Gift } from 'lucide-react';
import StoreHeader from '../../components/layout/StoreHeader';
import { CombosListBody } from '../../components/combos/ComboOffers';

export const metadata: Metadata = {
  title: 'Combo Offers | SanskarVirasat',
  description: 'Bundles of Bihari favourites at a combo price. Buy together and save.',
};

export default function CombosPage() {
  return (
    <main className="combos-page">
      <StoreHeader showSubNav />
      <nav className="wrap catalog-breadcrumbs" aria-label="Breadcrumb">
        <Link href="/">Home</Link>
        <span className="crumb-sep">/</span>
        <span aria-current="page">Combo offers</span>
      </nav>
      <section className="wrap combos-page-body">
        <header className="combos-page-head">
          <h1><Gift size={22} aria-hidden="true" /> Combo Offers</h1>
          <p className="muted">Hand-picked bundles at one combo price. Add a whole set to your cart in one click.</p>
        </header>
        <CombosListBody />
      </section>
    </main>
  );
}
