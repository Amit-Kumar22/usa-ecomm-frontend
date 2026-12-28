import AdminLayout from '../../../../components/admin/AdminLayout';
import IssuesManager from '../../../../components/admin/issues/IssuesManager';

export default function AdminRefundApprovedIssuesPage() {
  return (
    <AdminLayout>
      <IssuesManager initialStatus="REFUND_APPROVED" />
    </AdminLayout>
  );
}
