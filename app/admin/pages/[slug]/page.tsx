'use client';

import React from 'react';
import AdminLayout from '../../../../components/admin/AdminLayout';
import PageEditor from '../../../../components/admin/pages/PageEditor';

export default function AdminEditPageRoute({
  params,
}: {
  params: { slug: string };
}) {
  return (
    <AdminLayout>
      <PageEditor slug={params.slug} />
    </AdminLayout>
  );
}
