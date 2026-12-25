'use client';
import { useState } from 'react';
import useSWR from 'swr';
import { getJson } from '@/lib/api';

/** The shared catalog: every sentence anyone analysed. Public, so no sign-in is needed to read it. */
export interface CatalogEntry {
  id: number;
  sentence: string;
  translation: string;
  createdAt: string;
}
interface Page {
  items: CatalogEntry[];
  nextCursor: number | null;
}

const KEY = '/api/vocab/sentences';

export function useCatalog() {
  const sample = process.env.NEXT_PUBLIC_USE_SAMPLE === '1';
  const first = useSWR<Page>(sample ? null : KEY, getJson<Page>);
  const [more, setMore] = useState<Page[]>([]);
  const [loadingMore, setLoadingMore] = useState(false);
  const pages = first.data ? [first.data, ...more] : [];
  const nextCursor = pages.length ? pages[pages.length - 1].nextCursor : null;

  return {
    entries: pages.flatMap((p) => p.items),
    loading: first.isLoading,
    error: first.error as Error | undefined,
    hasMore: nextCursor !== null,
    loadingMore,
    async loadMore() {
      if (nextCursor === null) return;
      setLoadingMore(true);
      try {
        const page = await getJson<Page>(`${KEY}?cursor=${nextCursor}`);
        setMore((m) => [...m, page]);
      } finally {
        setLoadingMore(false);
      }
    },
    /** Re-read from the top (a new sentence was added, or one was edited). Extra pages are dropped: their cursors would now be stale. */
    refresh() {
      setMore([]);
      return first.mutate();
    },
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
