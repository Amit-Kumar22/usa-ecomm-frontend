'use client';

import AdminLayout from '../../../../components/admin/AdminLayout';
import BlogEditor from '../../../../components/admin/blog/BlogEditor';

export default function AdminEditBlogPage({ params }: { params: { postId: string } }) {
  return <AdminLayout><BlogEditor key={params.postId} postId={decodeURIComponent(params.postId)} /></AdminLayout>;
}
