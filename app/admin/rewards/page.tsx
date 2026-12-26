'use client';

import React from 'react';
import AdminLayout from '../../../components/admin/AdminLayout';
import AdminRewardsManager from '../../../components/admin/rewards/AdminRewardsManager';

/** ADMIN/SUPER_ADMIN manage; SUPPORT views balances and history (enforced again by the API). */
export default function AdminRewardsPage() {
  return (
    <AdminLayout allowStaff>
      <AdminRewardsManager />
    </AdminLayout>
  );
}
