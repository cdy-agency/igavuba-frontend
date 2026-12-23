import { AuthShell } from '@/components/auth/auth-shell';
import { GoogleAuthProvider } from '@/components/auth/google-auth-provider';
import { LoginForm } from '@/components/auth/login-form';

export default function LoginPage() {
  return (
    <AuthShell heroLine1="One more step" heroLine2="Creating Memories">
      <GoogleAuthProvider>
        <LoginForm />
      </GoogleAuthProvider>
    </AuthShell>
  );
}
