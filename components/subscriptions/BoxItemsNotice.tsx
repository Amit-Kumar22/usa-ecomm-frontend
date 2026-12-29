import React from 'react';
import { AlertTriangle, CheckCircle2 } from 'lucide-react';
import { PlanImage } from './PlanParts';
import { boxItemName, boxItemReason, type BoxItemsReport } from '../../lib/subscription-box-items';
import type { SubscriptionPlanItem } from '../../types/subscription.types';

function ProductRow({ item, suffix, note }: { item: SubscriptionPlanItem; suffix?: string; note?: string }) {
  return (
    <li>
      <span className="sbx-item-media"><PlanImage src={item.imageUrl} alt="" /></span>
      <div>
        <b>{boxItemName(item)}</b>{suffix}
        {note && <small>{note}</small>}
      </div>
    </li>
  );
}

/** Which of a box's products did not reach the cart, and which did. */
export default function BoxItemsNotice({ report }: { report: BoxItemsReport }) {
  const { missing, failed, added, candidates } = report;
  const single = failed?.length === 1;
  const products = `${missing} ${missing === 1 ? 'product' : 'products'}`;
  return (
    <div className="sbx-missing">
      {!single && (
        <p>
          <AlertTriangle size={13} aria-hidden="true" />{' '}
          <b>{failed ? 'The following products could not be added to your cart:'
            : candidates ? `${missing} of these ${candidates.length} products could not be added to your cart. The store doesn’t say which:`
              : `${products} could not be added to your cart. Product names are not available for this box.`}</b>
        </p>
      )}
      {failed && (
        <ul>
          {failed.map((item) => (
            <ProductRow key={item.variantId} item={item} suffix={single ? ' could not be added to your cart.' : undefined} note={boxItemReason(item)} />
          ))}
        </ul>
      )}
      {candidates && (
        <ul>
          {candidates.map(({ item, inCart }) => (
            <ProductRow key={item.variantId} item={item} note={inCart === null ? undefined : inCart ? 'In your cart now' : 'Not in your cart now'} />
          ))}
        </ul>
      )}
      {added.length > 0 && <>
        <p className="is-added"><CheckCircle2 size={13} aria-hidden="true" /> <b>Added to your cart:</b></p>
        <ul>{added.map((item) => <ProductRow key={item.variantId} item={item} />)}</ul>
      </>}
    </div>
  );
}
