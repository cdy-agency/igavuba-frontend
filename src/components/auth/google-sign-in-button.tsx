'use client';

import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { useRouter } from 'next/navigation';
import { GoogleLogin, type CredentialResponse } from '@react-oauth/google';
import { Loader2 } from 'lucide-react';
import { useGoogleLoginMutation } from '@/hooks/use-auth-mutations';
import { useAuth } from '@/lib/hooks/use-auth';
import { getApiErrorMessage } from '@/lib/auth';
import { toast } from '@/lib/toast';
import { PROTECTED_ROUTES } from '@/lib/routes';
import { cn } from '@/lib/utils';

/** Official multicolor “G” (same artwork Google uses on sign-in buttons). */
function GoogleBrandIcon() {
  return (
    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-border/20 bg-white shadow-sm">
      <svg className="h-[18px] w-[18px]" viewBox="0 0 48 48" aria-hidden>
        <path
          fill="#EA4335"
          d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
        />
        <path
          fill="#4285F4"
          d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.56 2.95-2.23 5.46-4.75 7.14l7.98 6.19C43.98 37.03 46.98 31.26 46.98 24.55z"
        />
        <path
          fill="#FBBC05"
          d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
        />
        <path
          fill="#34A853"
          d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.98-6.19c-2.16 1.45-4.92 2.3-7.91 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
        />
      </svg>
    </span>
  );
}

export function AuthEmailDivider() {
  return (
    <div className="relative my-7">
      <div className="absolute inset-0 flex items-center" aria-hidden>
        <div className="w-full border-t border-panel-border/70" />
      </div>
      <p className="relative flex justify-center text-[11px] font-medium uppercase tracking-[0.14em]">
        <span className="bg-panel px-3 text-panel-muted">Or continue with email</span>
      </p>
    </div>
  );
}

const GOOGLE_LABELS = {
  login: 'Continue with Google',
  register: 'Sign up with Google',
} as const;

export function GoogleSignInButton({ mode }: { mode: 'login' | 'register' }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { setSession, setPendingVerification } = useAuth();
  const googleLogin = useGoogleLoginMutation();
  const shellRef = useRef<HTMLDivElement>(null);
  const [buttonWidth, setButtonWidth] = useState(400);

  useEffect(() => {
    const node = shellRef.current;
    if (!node) return;

    const updateWidth = () => {
      const next = Math.floor(node.getBoundingClientRect().width);
      if (next > 0) setButtonWidth(Math.min(400, next));
    };

    updateWidth();
    const observer = new ResizeObserver(updateWidth);
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  const handleSuccess = async (response: CredentialResponse) => {
    const credential = response.credential;
    if (!credential) {
      toast.error('Google did not return a sign-in token. Please try again.');
      return;
    }

    try {
      const result = await googleLogin.mutateAsync({ credential });
      setSession(result);
      setPendingVerification(null);
      toast.success(
        result.message,
        mode === 'register' ? 'Your student account is ready' : 'You are now signed in',
      );

      const redirect = searchParams.get('redirect');
      router.push(redirect || PROTECTED_ROUTES.DASHBOARD);
    } catch (error) {
      toast.error(
        getApiErrorMessage(error, 'Unable to sign in with Google. Please try again.'),
      );
    }
  };

  const label = GOOGLE_LABELS[mode];

  return (
    <section className="mb-1 space-y-3" aria-label="Google sign-in">
      <div
        ref={shellRef}
        className={cn('auth-google-shell', googleLogin.isPending && 'pointer-events-none opacity-80')}
      >
        <div className="auth-google-visual" aria-hidden>
          {googleLogin.isPending ? (
            <>
              <Loader2 className="h-5 w-5 animate-spin text-panel-subtle" />
              <span>Connecting to Google…</span>
            </>
          ) : (
            <>
              <GoogleBrandIcon />
              <span>{label}</span>
            </>
          )}
        </div>
        {!googleLogin.isPending ? (
          <div className="auth-google-overlay" aria-hidden>
            <GoogleLogin
              onSuccess={handleSuccess}
              onError={() => {
                toast.error('Google sign-in was cancelled or failed.');
              }}
              type="standard"
              theme="outline"
              size="large"
              shape="rectangular"
              text="continue_with"
              width={buttonWidth}
              locale="en"
            />
          </div>
        ) : null}
      </div>
      <AuthEmailDivider />
    </section>
  );
}
