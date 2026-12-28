import AdminLayout from '../../../../components/admin/AdminLayout';
import IssuesManager from '../../../../components/admin/issues/IssuesManager';

export default function AdminExchangeApprovedIssuesPage() {
  return (
    <AdminLayout>
      <IssuesManager initialStatus="EXCHANGE_APPROVED" />
    </AdminLayout>
  );
}
