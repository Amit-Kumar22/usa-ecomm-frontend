import type { Metadata } from 'next';
import AuthShell from '../../components/auth/AuthShell';
import ForgotPasswordForm from '../../components/auth/ForgotPasswordForm';

export const metadata: Metadata = { title: 'Forgot Password | SanskarVirasat' };

export default function ForgotPasswordPage() {
  return (
    <AuthShell
      title="Forgot Password"
      heading="Forgot your password? It happens"
      description="Tell us your email and we’ll send you a link to choose a new one."
      note="Reset links work once and expire after 30 minutes."
    >
      <ForgotPasswordForm />
    </AuthShell>
  );
}
