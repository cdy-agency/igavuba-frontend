/** Public OAuth client ID — must match backend GOOGLE_CLIENT_ID */
export const GOOGLE_OAUTH_CLIENT_ID =
  process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID?.trim() ?? '';

export function isGoogleAuthConfigured() {
  return GOOGLE_OAUTH_CLIENT_ID.length > 0;
}