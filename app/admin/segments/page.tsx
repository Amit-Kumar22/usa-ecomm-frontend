'use client';

import React from 'react';
import AdminLayout from '../../../components/admin/AdminLayout';
import AdminSegmentsManager from '../../../components/admin/segments/AdminSegmentsManager';

export default function AdminSegmentsPage() {
  return (
    <AdminLayout>
      <AdminSegmentsManager />
    </AdminLayout>
  );
}
