'use client';
import { useMemo, useSyncExternalStore } from 'react';
import type { ParseResult } from '@/lib/vocab';

const KEY = 'vocab_history';
const MAX = 50;

export interface HistoryEntry {
  id: string;
  sentence: string;
  createdAt: number;
  result: ParseResult;
}

/** Same sentence = same text ignoring case and spaces, so "Yukkuri hanashite kudasai" and "yukkuri  hanashite kudasai" collide. */
export const sentenceKey = (s: string) => s.toLowerCase().replace(/\s+/g, '');

const listeners = new Set<() => void>();
const raw = () => {
  try {
    return localStorage.getItem(KEY) ?? '[]';
  } catch {
    return '[]';
  }
};

function parse(json: string): HistoryEntry[] {
  try {
    const v = JSON.parse(json);
    if (!Array.isArray(v)) return [];
    // entries saved before translations existed stored the bare item array
    return v.map((e) => (Array.isArray(e.result) ? { ...e, result: { translation: '', items: e.result } } : e));
  } catch {
    return [];
  }
}

function write(list: HistoryEntry[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(list));
  } catch {
    // storage full or unavailable: history is a convenience, never block the lookup
  }
  listeners.forEach((l) => l());
}

const read = () => parse(raw());
const commit = (fn: (l: HistoryEntry[]) => HistoryEntry[]) => write(fn(read())); // re-read so tabs don't clobber each other

export function useVocabHistory() {
  const json = useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => void listeners.delete(cb);
    },
    raw,
    () => '[]',
  );
  const entries = useMemo(() => parse(json), [json]);

  return {
    entries,
    getAll: read,
    add: (sentence: string, result: ParseResult) =>
      commit((l) => [
        { id: crypto.randomUUID(), sentence, createdAt: Date.now(), result },
        ...l.filter((e) => sentenceKey(e.sentence) !== sentenceKey(sentence)), // same sentence: replace and move to top
      ].slice(0, MAX)),
    /** Save an edit in place, without moving the entry or changing its time. */
    patch: (sentence: string, result: ParseResult) =>
      commit((l) => l.map((e) => (sentenceKey(e.sentence) === sentenceKey(sentence) ? { ...e, result } : e))),
    remove: (id: string) => commit((l) => l.filter((e) => e.id !== id)),
    clear: () => commit(() => []),
  };
}

export function timeAgo(ts: number): string {
  const s = Math.max(0, (Date.now() - ts) / 1000);
  if (s < 60) return 'Vừa xong';
  if (s < 3600) return `${Math.floor(s / 60)} phút trước`;
  if (s < 86400) return `${Math.floor(s / 3600)} giờ trước`;
  const d = new Date(ts);
  const hm = d.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
  if (s < 172800) return `Hôm qua ${hm}`;
  return `${d.toLocaleDateString('vi-VN')} ${hm}`;
}
