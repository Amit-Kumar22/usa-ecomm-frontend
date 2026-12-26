import React from 'react';
import { saleStatusInfo } from '../../../lib/sales';

export default function SaleStatusBadge({ status }: { status: string | null | undefined }) {
  const info = saleStatusInfo(status);
  return <span className={`badge ${info.tone}`}>{info.label}</span>;
}
