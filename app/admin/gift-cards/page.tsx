'use client';

import React from 'react';
import AdminLayout from '../../../components/admin/AdminLayout';
import AdminGiftCardsManager from '../../../components/admin/gift-cards/AdminGiftCardsManager';

export default function AdminGiftCardsPage() {
  return (
    <AdminLayout allowStaff>
      <AdminGiftCardsManager />
    </AdminLayout>
  );
}
