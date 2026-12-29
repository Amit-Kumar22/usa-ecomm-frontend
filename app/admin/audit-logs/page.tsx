import AdminLayout from '../../../components/admin/AdminLayout';
import AuditLogsManager from '../../../components/admin/audit-logs/AuditLogsManager';

/** ADMIN and SUPER_ADMIN only: AdminLayout turns other roles away and the API checks every request. */
export default function AdminAuditLogsPage() {
  return (
    <AdminLayout>
      <AuditLogsManager />
    </AdminLayout>
  );
}
