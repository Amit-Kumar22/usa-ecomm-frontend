import AdminLayout from '../../../components/admin/AdminLayout';
import AdminPreordersManager from '../../../components/admin/preorders/AdminPreordersManager';

// Staff can open it (SUPPORT views read-only); editing and allocation are ADMIN / SUPER_ADMIN only.
export default function AdminPreordersPage() {
  return (
    <AdminLayout allowStaff>
      <AdminPreordersManager />
    </AdminLayout>
  );
}
