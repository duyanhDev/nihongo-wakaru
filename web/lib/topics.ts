'use client';
import useSWR from 'swr';
import { api, getJson } from '@/lib/api';
import { useUser } from '@/lib/auth';

/** Who speaks in the Hội thoại view; `by` maps a sentence id to an index into `speakers`. */
export interface Cast {
  speakers: { name: string; emoji: string }[];
  by: Record<string, number>;
}
export interface Topic {
  id: number;
  name: string;
  count: number;
  cast: Cast | null;
}
interface TopicList {
  topics: Topic[];
  unassigned: number;
}

/** The catalog filter: one topic, 'none' (Chưa phân loại) or null (all). */
export type TopicFilter = number | 'none' | null;

const KEY = '/api/vocab/topics';

/** The signed-in user's topics. Guests have none (the server answers 401), so nothing is requested for them. */
export function useTopics() {
  const { user } = useUser();
  const { data, mutate } = useSWR(user ? ([KEY, user.id] as const) : null, ([url]) => getJson<TopicList>(url));
  return {
    topics: data?.topics ?? [],
    /** Sentences with no topic ("Chưa phân loại"). */
    unassigned: data?.unassigned ?? 0,
    refresh: () => mutate(),
    /** Throws with a Vietnamese message (duplicate name, limit reached...). */
    async create(name: string) {
      const t = await api<Topic>('POST', KEY, { name });
      await mutate();
      return t;
    },
    async rename(id: number, name: string) {
      await api('PATCH', `${KEY}/${id}`, { name });
      await mutate();
    },
    /** The LLM decides who speaks each line and names the speakers (one request); saved on the topic. `reorder` also puts the lines in the right order; resolves to whether it did. Throws with a Vietnamese message. */
    async castWithAi(id: number, reorder = false) {
      const r = await api<{ reordered: boolean }>('POST', `${KEY}/${id}/cast${reorder ? '?reorder=1' : ''}`);
      await mutate();
      return r.reordered;
    },
    async saveCast(id: number, cast: Cast) {
      await api('PUT', `${KEY}/${id}/cast`, cast);
      await mutate();
    },
    /** The topic's sentences stay, as "Chưa phân loại". */
    async remove(id: number) {
      await api('DELETE', `${KEY}/${id}`);
      await mutate();
    },
  };
}
