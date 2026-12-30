import type { Metadata } from 'next';
import HomeClient from '../components/catalog/HomeClient';

export const metadata: Metadata = {
  title: 'SanskarVirasat | Authentic Flavours of Bihar',
  description:
    'Shop authentic Bihari sweets, snacks, sattu, makhana and regional specialities, delivered fresh across the USA.',
  openGraph: {
    title: 'SanskarVirasat | Authentic Flavours of Bihar',
    description:
      'Shop authentic Bihari sweets, snacks, sattu, makhana and regional specialities, delivered fresh across the USA.',
    type: 'website',
  },
};

export default function Home() {
  return <HomeClient />;
}
