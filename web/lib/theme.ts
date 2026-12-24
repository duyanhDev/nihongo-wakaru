'use client';
import { useEffect, useSyncExternalStore } from 'react';

export type Theme = 'light' | 'dark' | 'system';
const KEY = 'theme';
const subs = new Set<() => void>();
const DARK_Q = '(prefers-color-scheme: dark)';

const get = (): Theme => {
  try {
    return (localStorage.getItem(KEY) as Theme) || 'system';
  } catch {
    return 'system';
  }
};

function apply(t: Theme) {
  const dark = t === 'dark' || (t === 'system' && matchMedia(DARK_Q).matches);
  document.documentElement.classList.toggle('dark', dark);
}

export function setTheme(t: Theme) {
  try {
    localStorage.setItem(KEY, t);
  } catch {
    // private mode: theme still applies for this visit
  }
  apply(t);
  subs.forEach((f) => f());
}

export const toggleTheme = () => setTheme(document.documentElement.classList.contains('dark') ? 'light' : 'dark');

/** Mount once (in the app shell): keeps the class in sync and follows the OS when set to "system". */
export function useTheme() {
  const theme = useSyncExternalStore(
    (cb) => {
      subs.add(cb);
      return () => void subs.delete(cb);
    },
    get,
    () => 'system' as Theme,
  );
  useEffect(() => {
    apply(theme);
    const mq = matchMedia(DARK_Q);
    const on = () => theme === 'system' && apply('system');
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, [theme]);
  return theme;
}
