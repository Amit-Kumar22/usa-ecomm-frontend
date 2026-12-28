import AuthShell from './AuthShell';
import ResetPasswordForm, { type PasswordLinkKind } from './ResetPasswordForm';

const COPY = {
  reset: {
    title: 'Set New Password',
    heading: 'Choose a new password and you’re back in',
    description: 'Pick something you don’t use anywhere else. You’ll sign in with it right after this.',
    note: 'Reset links work once and expire after 30 minutes.',
  },
  invite: {
    title: 'Set Your Password',
    heading: 'Welcome to the team',
    description: 'Create a password to finish setting up your account, then sign in with your email.',
    note: 'Invitation links work once and expire after 72 hours.',
  },
};

/** The page behind the emailed password links. Both kinds carry ?token= and use the same API. */
export default function SetNewPassword({ kind, token }: { kind: PasswordLinkKind; token?: string | string[] }) {
  const value = (Array.isArray(token) ? token[0] : token)?.trim() ?? '';
  return (
    <AuthShell {...COPY[kind]}>
      <ResetPasswordForm token={value} kind={kind} />
    </AuthShell>
  );
}
