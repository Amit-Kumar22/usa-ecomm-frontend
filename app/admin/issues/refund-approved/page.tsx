import AdminLayout from '../../../../components/admin/AdminLayout';
import IssuesManager from '../../../../components/admin/issues/IssuesManager';

export default function AdminRefundApprovedIssuesPage() {
  return (
    <AdminLayout allowStaff>
      <IssuesManager initialStatus="REFUND_APPROVED" />
    </AdminLayout>
  );
}
