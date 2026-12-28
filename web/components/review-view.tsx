'use client';
import { useMemo, useState } from 'react';
import { ArrowRight, GraduationCap, Search } from 'lucide-react';
import { toast } from 'sonner';
import useSWR from 'swr';
import { ReviewFlow } from '@/components/review-flow';
import { SignInPrompt } from '@/components/sign-in-prompt';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { getJson } from '@/lib/api';
import { useUser } from '@/lib/auth';
import type { CatalogEntry } from '@/lib/catalog';
import { shuffle } from '@/lib/review';
import { useTopics } from '@/lib/topics';

const MAX_REVIEW = 30; // each sentence is one request when the quiz is built
const MAX_PAGES = 10; // 200 sentences is plenty to choose from

type Source = number | 'none'; // a topic, or sentences without one

/** Every sentence of the given sources (all of them when none is given), page by page. */
async function loadAll(key: string): Promise<CatalogEntry[]> {
  const seen = new Map<number, CatalogEntry>();
  for (const src of key === 'all' ? [null] : key.split(',')) {
    let got = 0;
    for (let p = 1; p <= MAX_PAGES; p++) {
      const page = await getJson<{ items: CatalogEntry[]; total: number }>(`/api/vocab/sentences?page=${p}${src === null ? '' : `&topicId=${src}`}`);
      for (const e of page.items) seen.set(e.id, e);
      got += page.items.length;
      if (!page.items.length || got >= page.total) break;
    }
  }
  return [...seen.values()];
}

/** The Ôn tập menu: choose where the questions come from (topics), fine-tune the sentences, then build a 4-choice quiz. */
export function ReviewView({ initialTopic }: { initialTopic: number | null }) {
  const { user, loading: userLoading } = useUser();
  const { topics, unassigned } = useTopics();
  const [source, setSource] = useState<Source | null>(initialTopic); // null = every sentence
  const [off, setOff] = useState<Set<number>>(new Set()); // unticked sentences; everything starts ticked
  const [q, setQ] = useState('');
  const [quiz, setQuiz] = useState<{ entries: CatalogEntry[]; extra: CatalogEntry[] } | null>(null); // fixed at start, so a background reload cannot reshuffle a running quiz

  const key = source === null ? 'all' : String(source);
  const { data, error, isLoading } = useSWR(user ? (['review-sentences', user.id, key] as const) : null, ([, , k]) => loadAll(k));
  const all = useMemo(() => data ?? [], [data]);
  const shown = useMemo(() => {
    const n = q.trim().toLowerCase();
    return n ? all.filter((e) => e.sentence.toLowerCase().includes(n) || e.translation.toLowerCase().includes(n)) : all;
  }, [all, q]);
  const picked = all.filter((e) => !off.has(e.id));
  const topicName = (id: number | null) => topics.find((t) => t.id === id)?.name ?? 'Chưa phân loại';

  if (userLoading) return null;
  if (!user) return <SignInPrompt what="bài ôn tập" />;
  if (quiz) return <ReviewFlow entries={quiz.entries} extra={quiz.extra} onClose={() => setQuiz(null)} />;

  const setShown = (on: boolean) =>
    setOff((cur) => {
      const n = new Set(cur);
      for (const e of shown) {
        if (on) n.delete(e.id);
        else n.add(e.id);
      }
      return n;
    });
  const toggle = (id: number) =>
    setOff((cur) => {
      const n = new Set(cur);
      if (!n.delete(id)) n.add(id);
      return n;
    });
  function start() {
    if (picked.length > MAX_REVIEW) toast.info(`Đã chọn ${picked.length} câu, bài ôn tập lấy ngẫu nhiên ${MAX_REVIEW} câu.`);
    const entries = picked.length > MAX_REVIEW ? shuffle(picked).slice(0, MAX_REVIEW) : picked;
    setQuiz({ entries, extra: all.filter((e) => !entries.includes(e)) });
  }

  const total = topics.reduce((n, t) => n + t.count, unassigned);
  const allShownOn = shown.length > 0 && shown.every((e) => !off.has(e.id));

  return (
    <div className="space-y-6">
      <section className="space-y-3">
        <h2 className="font-semibold">1. Chọn nguồn câu hỏi</h2>
        <select
          aria-label="Nguồn câu hỏi"
          value={source === null ? '' : String(source)}
          onChange={(e) => setSource(e.target.value === '' ? null : e.target.value === 'none' ? 'none' : Number(e.target.value))}
          className="h-11 w-full max-w-md rounded-xl border bg-card px-3 text-sm font-medium outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          <option value="">Tất cả câu ({total})</option>
          {topics.map((t) => (
            <option key={t.id} value={t.id}>{t.name} ({t.count})</option>
          ))}
          <option value="none">Chưa phân loại ({unassigned})</option>
        </select>
      </section>

      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-semibold">2. Chọn câu muốn ôn <span className="font-normal text-muted-foreground">({picked.length}/{all.length})</span></h2>
          <div className="relative w-full sm:w-72">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Tìm câu hoặc nghĩa…" aria-label="Tìm câu" className="h-9 pl-9" />
          </div>
        </div>
        {error && <p role="alert" className="text-sm text-destructive">Không tải được danh sách: {error.message}</p>}
        <div className="overflow-hidden rounded-2xl border bg-card">
          <div className="grid grid-cols-[2.5rem_1fr_1fr_auto] items-center gap-3 border-b bg-muted/40 px-3 py-2.5 text-sm font-semibold">
            <input type="checkbox" checked={allShownOn} onChange={(e) => setShown(e.target.checked)} aria-label="Chọn hoặc bỏ chọn tất cả câu đang hiện" className="size-4 accent-primary" />
            <span>Tiếng Nhật</span>
            <span>Nghĩa tiếng Việt</span>
            <span className="hidden w-32 sm:block">Chủ đề</span>
          </div>
          <ul className="divide-y">
            {shown.map((e) => (
              <li key={e.id}>
                <label className="grid cursor-pointer grid-cols-[2.5rem_1fr_1fr_auto] items-center gap-3 px-3 py-2.5 hover:bg-muted/50">
                  <input type="checkbox" checked={!off.has(e.id)} onChange={() => toggle(e.id)} aria-label={`Ôn câu ${e.sentence}`} className="size-4 accent-primary" />
                  <span lang="ja" className="font-jp min-w-0 text-lg font-bold break-words">{e.sentence}</span>
                  <span className="min-w-0 break-words">{e.translation}</span>
                  <span className="hidden w-32 truncate rounded-full border px-2.5 py-0.5 text-center text-xs sm:block">{topicName(e.topicId)}</span>
                </label>
              </li>
            ))}
            {!shown.length && (
              <li className="p-8 text-center text-muted-foreground">
                {isLoading ? 'Đang tải…' : all.length ? 'Không có câu nào khớp.' : 'Chưa có câu nào ở nguồn này.'}
              </li>
            )}
          </ul>
        </div>
      </section>

      <div className="sticky bottom-20 z-20 lg:bottom-4">
        <div className="flex flex-wrap items-center gap-3 rounded-2xl border bg-card/95 p-3 shadow-lg backdrop-blur">
          <GraduationCap className="size-5 text-primary" aria-hidden />
          <span className="flex-1 text-sm font-medium">
            {picked.length ? `Đã chọn ${picked.length} câu` : 'Chưa chọn câu nào'}
            {picked.length > MAX_REVIEW && <span className="font-normal text-muted-foreground"> · lấy ngẫu nhiên {MAX_REVIEW}</span>}
          </span>
          <Button size="lg" className="h-10" disabled={!picked.length} onClick={start}>Tiếp tục <ArrowRight /></Button>
        </div>
      </div>
    </div>
  );
}
