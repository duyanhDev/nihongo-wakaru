'use client';
import { useMemo, useSyncExternalStore } from 'react';
import type { VocabItem } from '@/lib/vocab';

const KEY = 'saved-vocab';
const listeners = new Set<() => void>();
const raw = () => {
  try {
    return localStorage.getItem(KEY) ?? '[]';
  } catch {
    return '[]';
  }
};
const parse = (json: string): VocabItem[] => {
  try {
    const v = JSON.parse(json);
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
};

export const wordKey = (w: Pick<VocabItem, 'surface' | 'dictionary_form'>) => `${w.surface}|${w.dictionary_form}`;

function commit(fn: (l: VocabItem[]) => VocabItem[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(fn(parse(raw()))));
  } catch {
    // storage full or unavailable: saving is a convenience, never block the UI
  }
  listeners.forEach((l) => l());
}

export function useSavedWords() {
  const json = useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => void listeners.delete(cb);
    },
    raw,
    () => '[]',
  );
  const words = useMemo(() => parse(json), [json]);
  const keys = useMemo(() => new Set(words.map(wordKey)), [words]);
  return {
    words,
    isSaved: (w: VocabItem) => keys.has(wordKey(w)),
    toggle: (w: VocabItem) =>
      commit((l) => (l.some((x) => wordKey(x) === wordKey(w)) ? l.filter((x) => wordKey(x) !== wordKey(w)) : [w, ...l])),
    update: (w: VocabItem) => commit((l) => l.map((x) => (wordKey(x) === wordKey(w) ? w : x))),
    remove: (w: VocabItem) => commit((l) => l.filter((x) => wordKey(x) !== wordKey(w))),
  };
}
