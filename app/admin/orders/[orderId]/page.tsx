'use client';

import React, { useMemo } from 'react';
import { useParams, useRouter } from 'next/navigation';
import AdminLayout from '../../../../components/admin/AdminLayout';
import OrderDetails from '../../../../components/orders/OrderDetails';
import { useAuth } from '../../../../context/AuthContext';
import { getOrderPermissions } from '../../../../lib/admin-orders';

export default function AdminOrderDetailsPage() {
  const params = useParams<{ orderId: string }>();
  const router = useRouter();
  const { accessToken, user } = useAuth();
  const permissions = useMemo(() => getOrderPermissions(user?.role), [user?.role]);
  const orderId = Array.isArray(params.orderId) ? params.orderId[0] : params.orderId;

  return (
    <AdminLayout allowStaff>
      <OrderDetails
        asPage
        orderId={orderId || null}
        token={accessToken}
        permissions={permissions}
        onClose={() => router.push('/admin/orders')}
        onChanged={() => router.refresh()}
      />
    </AdminLayout>
  );
}
