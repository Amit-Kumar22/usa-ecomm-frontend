import AdminLayout from '../../../../components/admin/AdminLayout';
import IssuesManager from '../../../../components/admin/issues/IssuesManager';

export default function AdminReshipApprovedIssuesPage() {
  return (
    <AdminLayout allowStaff>
      <IssuesManager initialStatus="RESHIP_APPROVED" />
    </AdminLayout>
  );
}
