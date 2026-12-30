import type { Metadata } from 'next';
import SalesListClient from '../../components/sales/SalesListClient';

export const metadata: Metadata = {
  title: 'Flash Sales | SanskarVirasat',
  description: 'Limited-time deals on authentic Bihari sweets, snacks and festival favourites.',
};

export default function SalesPage() {
  return <SalesListClient />;
}
