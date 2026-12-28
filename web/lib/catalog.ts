'use client';
import { useState } from 'react';
import useSWR from 'swr';
import { getJson } from '@/lib/api';
import type { TopicFilter } from '@/lib/topics';
import { useUser } from '@/lib/auth';

/** The signed-in user's own catalog. Guests have none (the server answers 401), so nothing is requested for them. */
export interface CatalogEntry {
  id: number;
  sentence: string;
  translation: string;
  createdAt: string;
  topicId: number | null;
  /** The sentence's words in romaji, joined; empty for rows saved before words were stored. */
  romaji: string;
}
interface Page {
  items: CatalogEntry[];
  total: number;
  page: number;
  pageSize: number;
}

const KEY = '/api/vocab/sentences';

export function useCatalog() {
  const { user } = useUser();
  const [page, setPage] = useState(1);
  const [search, setSearchRaw] = useState('');
  const [filter, setFilterRaw] = useState<TopicFilter>(null); // one topic, 'none' (no topic) or null (all)
  // The user id is part of the key so a different account never shows the previous one's cached sentences.
  const { data, error, isLoading, isValidating, mutate } = useSWR(
    user ? ([KEY, user.id, page, filter, search] as const) : null,
    ([url, , p, f, q]) => getJson<Page>(`${url}?page=${p}${f === null ? '' : `&topicId=${f}`}${q ? `&q=${encodeURIComponent(q)}` : ''}`),
    { keepPreviousData: true },
  );
  const countOf = (d?: Page) => (d ? Math.max(1, Math.ceil(d.total / d.pageSize)) : 1);
  const pageCount = countOf(data);

  return {
    entries: data?.items ?? [],
    loading: isLoading,
    error: error as Error | undefined,
    page,
    filter,
    search,
    setSearch: (q: string) => (setPage(1), setSearchRaw(q)),
    total: data?.total ?? 0,
    setFilter: (f: TopicFilter) => (setPage(1), setFilterRaw(f)),
    pageCount,
    changing: isValidating,
    setPage,
    /** Re-read the current page (a sentence was added, edited or removed). */
    refresh: async () => {
      const fresh = await mutate();
      // Deleting the last sentence of the last page leaves that page empty: step back.
      if (fresh && page > countOf(fresh)) setPage(countOf(fresh));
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
