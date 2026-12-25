'use client';
import { toast } from 'sonner';
import useSWR from 'swr';
import { api, getJson } from '@/lib/api';
import { useUser } from '@/lib/auth';
import type { VocabItem } from '@/lib/vocab';

export const WORDS_KEY = '/api/me/words';
const NONE: VocabItem[] = [];

export const wordKey = (w: Pick<VocabItem, 'surface' | 'dictionary_form'>) => `${w.surface}|${w.dictionary_form}`;

/** Saved words live in the user's account. Signed out, the list is empty and saving does nothing (`canSave` is false). */
export function useSavedWords() {
  const { user } = useUser();
  const { data, mutate } = useSWR<VocabItem[]>(user ? WORDS_KEY : null, getJson<VocabItem[]>);
  const words = data ?? NONE;
  const keys = new Set(words.map(wordKey));

  // Show the change at once, send it, and snap back if the server refuses.
  const apply = (next: VocabItem[], send: () => Promise<unknown>) =>
    mutate(async () => (await send(), next), { optimisticData: next, rollbackOnError: true, revalidate: false }).catch((e: Error) => void toast.error(e.message));

  const remove = (w: VocabItem) =>
    apply(words.filter((x) => wordKey(x) !== wordKey(w)), () =>
      api('DELETE', `${WORDS_KEY}?surface=${encodeURIComponent(w.surface)}&dictionary_form=${encodeURIComponent(w.dictionary_form)}`),
    );

  return {
    words,
    canSave: !!user,
    isSaved: (w: VocabItem) => keys.has(wordKey(w)),
    toggle: (w: VocabItem) => (!user ? undefined : keys.has(wordKey(w)) ? remove(w) : apply([w, ...words], () => api('PUT', WORDS_KEY, w))),
    remove,
  };
}
