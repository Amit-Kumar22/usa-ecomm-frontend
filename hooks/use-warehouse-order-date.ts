'use client';

import { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { adminOrdersService } from '../services/admin/admin-orders.service';
import { warehouseService } from '../services/warehouse.service';
import type { WarehouseOrder } from '../types/warehouse.types';

/**
 * Date of a warehouse order. GET /warehouse/orders/{id} sends no date, so it comes from the
 * order itself (admins) or from the fulfillment queue, whose only date is `paidAt` (warehouse staff).
 * `date` is null when neither has it, e.g. an order that has already left the queue.
 */
export function useWarehouseOrderDate(order: WarehouseOrder | null): { date: string | null; loading: boolean } {
  const { accessToken, isAdmin } = useAuth();
  const orderId = order?.orderId ?? '';
  const ownDate = order?.createdAt || order?.paidAt || null;
  const needed = Boolean(orderId && !ownDate && accessToken);
  const [found, setFound] = useState<{ orderId: string; date: string | null } | null>(null);
  const current = found?.orderId === orderId ? found : null;

  useEffect(() => {
    if (!needed) return;
    const controller = new AbortController();
    const fromQueue = () => warehouseService.findOrderPaidAt(orderId, accessToken, controller.signal);
    const request = isAdmin
      ? adminOrdersService.getById(orderId, accessToken, controller.signal)
        .then((detail) => detail.order?.createdAt || detail.paidAt || fromQueue(), fromQueue)
      : fromQueue();
    request
      .catch(() => null)
      .then((date) => { if (!controller.signal.aborted) setFound({ orderId, date }); });
    return () => controller.abort();
  }, [needed, orderId, accessToken, isAdmin]);

  return { date: ownDate ?? current?.date ?? null, loading: needed && !current };
}
