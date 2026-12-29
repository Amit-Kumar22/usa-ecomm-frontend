import { ShieldAlert } from 'lucide-react';
import { BLOG_ACCESS_DENIED } from '../../../lib/admin-blog';
import { CmsAccessBlocked } from '../pages/cmsShared';

/** Shown instead of the module when the API answers 401 (goes to sign-in) or 403. */
export default function BlogAccessBlocked({ status }: { status: 401 | 403 }) {
  if (status === 401) return <CmsAccessBlocked status={401} />;
  return (
    <div className="panel cms-blocked" role="alert">
      <ShieldAlert size={22} />
      <div><b>Access denied</b><span>{BLOG_ACCESS_DENIED}</span></div>
    </div>
  );
}
