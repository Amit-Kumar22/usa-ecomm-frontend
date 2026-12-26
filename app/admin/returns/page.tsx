'use client';

import React from 'react';
import AdminLayout from '../../../components/admin/AdminLayout';
import AdminReturnsManager from '../../../components/admin/returns/AdminReturnsManager';

export default function AdminReturnsPage() {
  return (
    <AdminLayout>
      <AdminReturnsManager />
    </AdminLayout>
  );
}
