import { redirect } from 'next/navigation';

export default function LegacySuppliersPage() {
  redirect('/admin/procurement/suppliers');
}
