import { LoaderCircle, ShieldCheck } from 'lucide-react';
import {
  customerOrderStatusLabel,
  customerOrderStatusTone,
  isOrderVerifying,
  ORDER_VERIFICATION_LABEL,
  ORDER_VERIFICATION_MESSAGE,
} from '../../lib/orders';

/** Order status badge for customer pages. Admin and warehouse screens use OrderStatusBadge. */
export function CustomerOrderStatusBadge({ status, prefix = '', title }: { status?: string | null; prefix?: string; title?: string }) {
  const verifying = isOrderVerifying(status);
  return (
    <span className={`badge ${customerOrderStatusTone(status)}${verifying ? ' order-verifying-badge' : ''}`} title={title}>
      {verifying && <LoaderCircle size={11} aria-hidden="true" />}
      {verifying ? '' : prefix}{customerOrderStatusLabel(status)}
    </span>
  );
}

/** Explains an order that is being verified; nothing for any other status. */
export function OrderVerificationNote({ status, showTitle = false }: { status?: string | null; showTitle?: boolean }) {
  if (!isOrderVerifying(status)) return null;
  return (
    <div className="order-verifying-note" role="status">
      <ShieldCheck size={16} aria-hidden="true" />
      <p>{showTitle && <b>{ORDER_VERIFICATION_LABEL}</b>}{ORDER_VERIFICATION_MESSAGE}</p>
    </div>
  );
}
