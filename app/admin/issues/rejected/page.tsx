import AdminLayout from '../../../../components/admin/AdminLayout';
import IssuesManager from '../../../../components/admin/issues/IssuesManager';

export default function AdminRejectedIssuesPage() {
  return (
    <AdminLayout>
      <IssuesManager initialStatus="REJECTED" />
    </AdminLayout>
  );
}
