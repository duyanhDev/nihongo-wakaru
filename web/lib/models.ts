'use client';
import useSWR from 'swr';
import { getJson } from '@/lib/api';
import { useUser } from '@/lib/auth';

export interface LlmModel {
  id: string;
  label: string;
}

/** Models the server lets the user pick for an analysis; the first one is the default. */
export function useModels() {
  const { user } = useUser();
  const { data } = useSWR(user ? ['/api/vocab/models', user.id] as const : null, ([url]) => getJson<{ models: LlmModel[] }>(url));
  return data?.models ?? [];
}
