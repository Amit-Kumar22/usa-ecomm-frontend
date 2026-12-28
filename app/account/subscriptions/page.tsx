import type { Metadata } from 'next';
import MySubscriptions from '../../../components/subscriptions/MySubscriptions';

export const metadata: Metadata = { title: 'My Subscriptions | Bihar Basket' };

/** The account layout requires signing in. */
export default function MySubscriptionsPage() {
  return <MySubscriptions />;
}
