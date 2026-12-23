import { AuthShell } from '@/components/auth/auth-shell';
import { GoogleAuthProvider } from '@/components/auth/google-auth-provider';
import { RegisterForm } from '@/components/auth/register-form';

export default function RegisterPage() {
  return (
    <AuthShell heroLine1="Welcome E-Learning" heroLine2="Start Your Journey">
      <GoogleAuthProvider>
        <RegisterForm />
      </GoogleAuthProvider>
    </AuthShell>
  );
}
