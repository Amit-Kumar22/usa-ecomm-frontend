'use client';

import React from 'react';
import {
  purchaseOrderStatusLabel,
  purchaseOrderStatusTone,
} from '../../../lib/procurement';

export default function PurchaseOrderStatusBadge({ status }: { status?: string | null }) {
  return (
    <span className={`badge ${purchaseOrderStatusTone(status)}`}>
      {purchaseOrderStatusLabel(status)}
    </span>
  );
}
