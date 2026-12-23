'use client';

import type { ReactNode } from 'react';
import { GoogleOAuthProvider } from '@react-oauth/google';
import {
  GOOGLE_OAUTH_CLIENT_ID,
  isGoogleAuthConfigured,
} from '@/lib/google-auth-config';

export function GoogleAuthProvider({ children }: { children: ReactNode }) {
  if (!isGoogleAuthConfigured()) {
    return children;
  }

  return (
    <GoogleOAuthProvider clientId={GOOGLE_OAUTH_CLIENT_ID}>{children}</GoogleOAuthProvider>
  );
}

export function isGoogleAuthEnabled() {
  return isGoogleAuthConfigured();
}