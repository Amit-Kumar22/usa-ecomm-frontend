import AdminLayout from '../../../components/admin/AdminLayout';
import IssuesManager from '../../../components/admin/issues/IssuesManager';

export default function AdminIssuesPage() {
  return (
    <AdminLayout allowStaff>
      <IssuesManager initialStatus={null} />
    </AdminLayout>
  );
}
