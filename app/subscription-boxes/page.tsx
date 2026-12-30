import type { Metadata } from 'next';
import SubscriptionPlansClient from '../../components/subscriptions/SubscriptionPlansClient';

export const metadata: Metadata = {
  title: 'Subscription Boxes | SanskarVirasat',
  description: 'Authentic Bihari sweets and snacks, ready for you on a schedule.',
};

export default function SubscriptionBoxesPage() {
  return <SubscriptionPlansClient />;
}
