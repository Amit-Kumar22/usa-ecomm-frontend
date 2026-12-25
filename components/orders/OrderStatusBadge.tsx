'use client';

import React from 'react';
import { PauseCircle } from 'lucide-react';
import {
  orderStatusBadgeTone,
  orderStatusLabel,
  paymentStatusBadgeTone,
  paymentStatusLabel,
  shipmentStatusBadgeTone,
  shipmentStatusLabel,
} from '../../lib/admin-orders';

type StatusKind = 'order' | 'payment' | 'shipment';

interface OrderStatusBadgeProps {
  value?: string | null;
  kind?: StatusKind;
  className?: string;
  title?: string;
}

function resolve(value: string | null | undefined, kind: StatusKind) {
  switch (kind) {
    case 'payment':
      return { tone: paymentStatusBadgeTone(value), label: paymentStatusLabel(value) };
    case 'shipment':
      return { tone: shipmentStatusBadgeTone(value), label: shipmentStatusLabel(value) };
    case 'order':
    default:
      return { tone: orderStatusBadgeTone(value), label: orderStatusLabel(value) };
  }
}

export default function OrderStatusBadge({ value, kind = 'order', className, title }: OrderStatusBadgeProps) {
  if (!value) {
    return <span className={`badge gray ${className ?? ''}`.trim()}>—</span>;
  }
  const { tone, label } = resolve(value, kind);
  // On hold: the warehouse cannot work on the order until it is resumed. Marked with its own
  // style and icon so it is not read as cancelled.
  const onHold = kind === 'order' && value === 'ON_HOLD';
  return (
    <span
      className={`badge ${onHold ? 'saffron order-badge-on-hold' : tone} ${className ?? ''}`.trim()}
      title={title ?? (onHold ? 'On hold: the warehouse cannot process this order until it is resumed' : label)}
    >
      {onHold && <PauseCircle size={11} aria-hidden="true" />}
      {label}
    </span>
  );
}

export { OrderStatusBadge };
