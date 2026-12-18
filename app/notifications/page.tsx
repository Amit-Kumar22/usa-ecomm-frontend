import { redirect } from 'next/navigation';

// The notifications page lives in the account area (signed-in layout + sidebar).
export default function NotificationsRedirect() {
  redirect('/account/notifications');
}
