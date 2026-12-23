'use client';

import { Suspense } from 'react';
import { Skeleton } from '@/components/ui/skeleton';
import { GoogleSignInButton } from '@/components/auth/google-sign-in-button';
import { isGoogleAuthEnabled } from '@/components/auth/google-auth-provider';

function GoogleSignInFallback() {
  return (
    <div className="mb-1 space-y-3" aria-hidden>
      <Skeleton className="h-12 w-full rounded bg-panel-input" />
      <Skeleton className="mx-auto h-3 w-56 bg-panel-input" />
      <Skeleton className="mx-auto mt-7 h-3 w-44 bg-panel-input" />
    </div>
  );
}

export function GoogleSignInSection({ mode }: { mode: 'login' | 'register' }) {
  if (!isGoogleAuthEnabled()) {
    if (process.env.NODE_ENV === 'development') {
      return (
        <p className="mt-6 rounded border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-center text-xs text-amber-200">
          Google sign-in is hidden: set <code className="text-amber-100">NEXT_PUBLIC_GOOGLE_CLIENT_ID</code>{' '}
          in <code className="text-amber-100">igavuba-fn/.env</code> and restart the dev server.
        </p>
      );
    }
    return null;
  }

  return (
    <Suspense fallback={<GoogleSignInFallback />}>
      <GoogleSignInButton mode={mode} />
    </Suspense>
  );
}