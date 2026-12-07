import AdminLayout from '../../../../components/admin/AdminLayout';
import IssuesManager from '../../../../components/admin/issues/IssuesManager';

export default function AdminOpenIssuesPage() {
  return (
    <AdminLayout allowStaff>
      <IssuesManager initialStatus="OPEN" />
    </AdminLayout>
  );
}
