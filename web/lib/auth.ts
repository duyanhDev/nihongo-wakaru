'use client';
import useSWR, { useSWRConfig } from 'swr';
import { api } from '@/lib/api';

export type Role = 'user' | 'editor' | 'admin';

export interface User {
  id: number;
  email: string | null;
  username: string | null;
  name: string | null;
  picture: string | null;
  role: Role;
}

/** Editors and admins may change the shared words and translations. The server checks this again on every edit. */
/** Best name to show for a user, whichever way they signed up. */
export const label = (u: Pick<User, 'name' | 'username' | 'email'>) => u.name ?? u.username ?? u.email ?? '?';

export const canEdit = (u: User | null) => u?.role === 'editor' || u?.role === 'admin';

const ME = '/api/auth/me';

// 401 just means "not signed in", which is a normal state, not an error.
async function fetchMe(): Promise<User | null> {
  const res = await fetch(ME);
  if (res.status === 401) return null;
  if (!res.ok) throw new Error(`Lỗi ${res.status}`);
  return res.json();
}

export function useUser() {
  const { mutate } = useSWRConfig();
  const sample = process.env.NEXT_PUBLIC_USE_SAMPLE === '1';
  const { data, isLoading } = useSWR(sample ? null : ME, fetchMe, { revalidateOnFocus: false });

  return {
    user: data ?? null,
    loading: isLoading,
    /** `credential` is the ID token from the Google button. Throws with a Vietnamese message on failure. */
    async login(credential: string) {
      const res = await fetch('/api/auth/google', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ credential }),
      });
      const body = await res.json().catch(() => null);
      if (!res.ok) throw new Error(Array.isArray(body?.message) ? body.message[0] : body?.message ?? `Lỗi ${res.status}`);
      await mutate(ME, body, { revalidate: false });
    },
    /** Username/password sign-in or sign-up. Throws with a Vietnamese message on failure. */
    async signIn(mode: 'login' | 'register', username: string, password: string) {
      await mutate(ME, await api<User>('POST', `/api/auth/${mode}`, { username, password }), { revalidate: false });
    },
    async logout() {
      await fetch('/api/auth/logout', { method: 'POST' });
      // Drop every cached per-user list (saved words...) so the next person on this browser sees none of it.
      await mutate(() => true, undefined, { revalidate: false });
    },
  };
}
