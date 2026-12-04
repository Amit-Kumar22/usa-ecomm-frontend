import type { Metadata } from 'next';
import HomeClient from '../components/catalog/HomeClient';

export const metadata: Metadata = {
  title: 'Bihar Basket | Authentic Flavours of Bihar',
  description:
    'Shop authentic Bihari sweets, snacks, sattu, makhana and regional specialities, delivered fresh across the USA.',
  openGraph: {
    title: 'Bihar Basket | Authentic Flavours of Bihar',
    description:
      'Shop authentic Bihari sweets, snacks, sattu, makhana and regional specialities, delivered fresh across the USA.',
    type: 'website',
  },
};

export default function Home() {
  return <HomeClient />;
}
