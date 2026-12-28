import AdminLayout from '../../../components/admin/AdminLayout';
import IssuesManager from '../../../components/admin/issues/IssuesManager';

export default function AdminIssuesPage() {
  return (
    <AdminLayout>
      <IssuesManager initialStatus={null} />
    </AdminLayout>
  );
}
