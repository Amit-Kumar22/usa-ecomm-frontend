import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { cache } from 'react';
import PlanDetailClient from '../../../components/subscriptions/PlanDetailClient';
import { subscriptionService } from '../../../services/subscription.service';
import type { SubscriptionPlan } from '../../../types/subscription.types';

/** One request per render for both metadata and the page. null on 404; other errors are rethrown. */
const loadPlan = cache(async (slug: string): Promise<SubscriptionPlan | null> => {
  try {
    const plan = await subscriptionService.getSubscriptionPlanBySlug(slug);
    return plan?.planId && plan.active !== false ? plan : null;
  } catch (err) {
    if ((err as { status?: unknown })?.status === 404) return null;
    throw err;
  }
});

export async function generateMetadata({ params }: { params: { slug: string } }): Promise<Metadata> {
  const plan = await loadPlan(params.slug).catch(() => null);
  if (!plan) return { title: 'Subscription Box | SanskarVirasat' };
  return {
    title: `${plan.name} | SanskarVirasat`,
    description: plan.description || `${plan.name}: a subscription box from SanskarVirasat.`,
    openGraph: plan.imageUrl ? { images: [{ url: plan.imageUrl, alt: plan.name }] } : undefined,
  };
}

export default async function SubscriptionPlanPage({ params }: { params: { slug: string } }) {
  const plan = await loadPlan(params.slug);
  if (!plan) notFound();
  return <PlanDetailClient plan={plan} />;
}
