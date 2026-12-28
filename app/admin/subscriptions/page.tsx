'use client';

import React from 'react';
import AdminLayout from '../../../components/admin/AdminLayout';
import AdminSubscriptionsManager from '../../../components/admin/subscriptions/AdminSubscriptionsManager';

export default function AdminSubscriptionsPage() {
  return (
    <AdminLayout>
      <AdminSubscriptionsManager />
    </AdminLayout>
  );
}
