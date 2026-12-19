'use client';

import AuthShell from '../../components/auth/AuthShell';
import RegisterForm from '../../components/auth/RegisterForm';

export default function RegisterPage() {
  return (
    <AuthShell
      active="register"
      title="Create account"
      heading="Home food from Bihar, one account away"
      description="Save your favourite regional treats and keep every order close at hand."
      note="A taste of home, delivered with care."
    >
      <RegisterForm />
    </AuthShell>
  );
}
