'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { CheckCircle2 } from 'lucide-react';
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
  const [toast, setToast] = useState('');
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Only successful actions report here; a failed one shows its error in its own dialog.
  const onChanged = useCallback((message: string) => {
    setToast(message);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(''), 4500);
    router.refresh();
  }, [router]);

  useEffect(() => () => {
    if (toastTimer.current) clearTimeout(toastTimer.current);
  }, []);

  return (
    <AdminLayout>
      <OrderDetails
        asPage
        orderId={orderId || null}
        token={accessToken}
        permissions={permissions}
        onClose={() => router.push('/admin/orders')}
        onChanged={onChanged}
      />
      {toast && (
        <div className="toast success" role="status">
          <CheckCircle2 size={16} style={{ verticalAlign: '-3px', marginRight: 6 }} />
          {toast}
        </div>
      )}
    </AdminLayout>
  );
}
