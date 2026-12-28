import AdminLayout from '../../../../components/admin/AdminLayout';
import IssuesManager from '../../../../components/admin/issues/IssuesManager';

export default function AdminOpenIssuesPage() {
  return (
    <AdminLayout>
      <IssuesManager initialStatus="OPEN" />
    </AdminLayout>
  );
}
