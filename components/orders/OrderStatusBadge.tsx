'use client';

import React from 'react';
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
  return (
    <span className={`badge ${tone} ${className ?? ''}`.trim()} title={title ?? label}>
      {label}
    </span>
  );
}

export { OrderStatusBadge };
