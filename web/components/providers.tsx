'use client';
import type { ReactNode } from 'react';
import { GoogleOAuthProvider } from '@react-oauth/google';
import { Toaster } from 'sonner';
import { useTheme } from '@/lib/theme';

const CLIENT_ID = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID ?? '';

export function Providers({ children }: { children: ReactNode }) {
  // No client id (not configured yet): render without it; the account button explains instead of crashing.
  const theme = useTheme();
  const app = CLIENT_ID ? <GoogleOAuthProvider clientId={CLIENT_ID}>{children}</GoogleOAuthProvider> : <>{children}</>;
  return (
    <>
      {app}
      <Toaster theme={theme} position="top-center" richColors closeButton />
    </>
  );
}
