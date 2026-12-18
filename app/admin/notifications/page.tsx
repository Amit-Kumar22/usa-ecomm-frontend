import AdminLayout from '../../../components/admin/AdminLayout';
import NotificationsManager from '../../../components/admin/notifications/NotificationsManager';

/** ADMIN, SUPER_ADMIN and SUPPORT (the API enforces the role; other staff see "Access denied"). */
export default function AdminNotificationsPage() {
  return (
    <AdminLayout allowStaff>
      <NotificationsManager />
    </AdminLayout>
  );
}
