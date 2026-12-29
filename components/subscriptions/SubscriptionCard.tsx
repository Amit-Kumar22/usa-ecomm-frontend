'use client';

import React from 'react';
import Link from 'next/link';
import { Copy, Gift, PauseCircle, PlayCircle, SkipForward, XCircle } from 'lucide-react';
import BoxItemsNotice from './BoxItemsNotice';
import { PlanImage } from './PlanParts';
import { boxItemsReport, type BoxItemsReport } from '../../lib/subscription-box-items';
import { boxState, formatDay, intervalLabel, planHref, subscriptionStatusInfo } from '../../lib/subscriptions';
import type { CartItem } from '../../types/cart.types';
import type { Subscription, SubscriptionAction, SubscriptionBox, SubscriptionPlan } from '../../types/subscription.types';

interface Props {
  subscription: Subscription;
  /** The plan as offered now, when it is. */
  plan?: SubscriptionPlan;
  /** Null while the cart is loading or could not be read. */
  cartItems: CartItem[] | null;
  busy: boolean;
  onAction: (action: SubscriptionAction) => void;
  onCopy: (code: string) => void;
}

function boxTitle(box: SubscriptionBox): string {
  const due = formatDay(box.dueOn);
  return [box.number ? `Box ${box.number}` : 'Box', due && `due ${due}`].filter(Boolean).join(' · ');
}

/** A box whose coupon can still be used. */
function ReadyBox({ box, report, onCopy }: { box: SubscriptionBox; report: BoxItemsReport | null; onCopy: (code: string) => void }) {
  const until = formatDay(box.couponValidUntil);
  return (
    <div className="sbx-ready">
      <div className="sbx-ready-title"><Gift size={15} aria-hidden="true" /> Your box is ready!</div>
      <small>{boxTitle(box)}</small>
      <div className="sbx-coupon">
        <span>Coupon Code: <code>{box.couponCode}</code></span>
        <button type="button" className="btn ghost small" onClick={() => onCopy(box.couponCode as string)}><Copy size={13} /> Copy Coupon</button>
      </div>
      {until && <small>Use this coupon before: <b>{until}</b></small>}
      <small>{!report ? 'Your box’s items are in your cart. ' : report.noneAdded ? '' : 'The other items were added to your cart. '}Enter this code under “Have a coupon?” at checkout.</small>
      {report && <BoxItemsNotice report={report} />}
      <Link className="btn primary small" href="/cart">Go to cart</Link>
    </div>
  );
}

function BoxLine({ box, report }: { box: SubscriptionBox; report: BoxItemsReport | null }) {
  const state = boxState(box);
  return (
    <li>
      <div>{boxTitle(box)}{report && <BoxItemsNotice report={report} />}</div>
      {state === 'ordered' ? <span className="sbx-line-state"><em className="badge green">Ordered</em> {box.orderNumber}</span>
        : state === 'expired' ? <span className="sbx-line-state"><em className="badge red">Coupon expired</em> {formatDay(box.couponValidUntil)}</span>
          : <span className="sbx-line-state"><em className="badge gray">{report?.noneAdded ? 'Not added' : report ? 'Partly added' : 'Added to cart'}</em></span>}
    </li>
  );
}

export default function SubscriptionCard({ subscription: sub, plan, cartItems, busy, onAction, onCopy }: Props) {
  const status = subscriptionStatusInfo(sub.status);
  const active = sub.status === 'ACTIVE';
  const paused = sub.status === 'PAUSED';
  const boxes = sub.recentBoxes ?? [];
  const ready = boxes.filter((box) => boxState(box) === 'ready');
  const rest = boxes.filter((box) => boxState(box) !== 'ready');
  // The latest box is always visible; earlier ones are folded away.
  const latest = rest.length > 0 && rest[0] === boxes[0] ? rest[0] : null;
  const history = latest ? rest.slice(1) : rest;
  const reportFor = (box: SubscriptionBox) => boxItemsReport(box, plan, cartItems, box === boxes[0]);
  const name = sub.planName || 'Subscription box';

  return (
    <article className="sbx-sub" aria-busy={busy}>
      <header>
        <span className="sbx-item-media"><PlanImage src={plan?.imageUrl} alt="" /></span>
        <div>
          <h2>{plan ? <Link href={planHref(plan.slug)}>{name}</Link> : name}</h2>
          <small>{intervalLabel(sub.intervalDays)}</small>
        </div>
        <span className={`badge ${status.tone}`}>{status.label}</span>
      </header>

      <dl className="sbx-facts">
        {active && <div><dt>Next box</dt><dd>{formatDay(sub.nextBoxOn) || '—'}</dd></div>}
        {paused && <div><dt>Next box</dt><dd>None until you resume</dd></div>}
        <div><dt>Started</dt><dd>{formatDay(sub.createdAt) || '—'}</dd></div>
        {sub.cancelledAt && <div><dt>Cancelled</dt><dd>{formatDay(sub.cancelledAt)}</dd></div>}
        {typeof sub.boxes === 'number' && <div><dt>Boxes so far</dt><dd>{sub.boxes}</dd></div>}
      </dl>

      {ready.map((box) => <ReadyBox key={box.boxId} box={box} report={reportFor(box)} onCopy={onCopy} />)}
      {latest && <ul className="sbx-lines"><BoxLine box={latest} report={reportFor(latest)} /></ul>}
      {history.length > 0 && (
        <details className="sbx-history">
          <summary>Earlier boxes ({history.length})</summary>
          <ul className="sbx-lines">{history.map((box) => <BoxLine key={box.boxId} box={box} report={reportFor(box)} />)}</ul>
        </details>
      )}

      {(active || paused) && (
        <div className="sbx-sub-actions">
          {active && <button type="button" className="btn ghost small" disabled={busy} onClick={() => onAction('skip')}><SkipForward size={13} /> Skip Next Box</button>}
          {active && <button type="button" className="btn ghost small" disabled={busy} onClick={() => onAction('pause')}><PauseCircle size={13} /> Pause</button>}
          {paused && <button type="button" className="btn primary small" disabled={busy} onClick={() => onAction('resume')}><PlayCircle size={13} /> Resume</button>}
          <button type="button" className="btn ghost small sbx-cancel" disabled={busy} onClick={() => onAction('cancel')}><XCircle size={13} /> Cancel Subscription</button>
        </div>
      )}
    </article>
  );
}
