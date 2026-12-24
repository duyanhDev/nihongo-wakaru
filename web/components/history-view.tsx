'use client';
import { useEffect, useState } from 'react';
import { ArrowDownNarrowWide, ArrowUpNarrowWide, History, Trash2 } from 'lucide-react';
import { fetchSentences, saveSentence, type DbSentence } from '@/lib/vocab';
import { timeAgo, type HistoryEntry } from '@/lib/vocab-history';

const joined = (e: HistoryEntry) => e.result.items.map((w) => w.surface).join('');

interface Props {
  entries: HistoryEntry[];
  onSelect: (e: HistoryEntry) => void;
  onRemove: (id: string) => void;
  onOpenSentence: (sentence: string) => void;
}

/** Every analysed sentence, by database id (or by time for the browser-only fallback). Low to high unless flipped. */
export function HistoryView({ entries, onSelect, onRemove, onOpenSentence }: Props) {
  // null = still loading or backend unreachable; [] = backend has no sentences yet. Both fall back to this browser's history.
  const [asc, setAsc] = useState(true); // id low to high by default
  const dir = asc ? 1 : -1;
  const [db, setDb] = useState<DbSentence[] | null>(null);
  useEffect(() => {
    let stale = false;
    (async () => {
      try {
        let rows = await fetchSentences();
        // Push sentences that exist only in this browser, oldest first so their ids follow the order they were learned.
        const have = new Set(rows.map((r) => r.sentence));
        const missing = [...entries].sort((a, b) => a.createdAt - b.createdAt).filter((e) => !have.has(joined(e)));
        if (missing.length) {
          for (const e of missing) await saveSentence(joined(e), e.result.translation);
          rows = await fetchSentences();
        }
        if (!stale) setDb(rows);
      } catch {
        if (!stale) setDb(null); // backend down: show the browser-only list
      }
    })();
    return () => {
      stale = true;
    };
  }, [entries]);

  const toggle = (
    <button
      onClick={() => setAsc((a) => !a)}
      className="mb-3 inline-flex h-9 items-center gap-2 rounded-lg border bg-card px-3 text-sm font-medium outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50"
    >
      {asc ? <ArrowUpNarrowWide className="size-4" /> : <ArrowDownNarrowWide className="size-4" />}
      {asc ? 'Id thấp → cao' : 'Id cao → thấp'}
    </button>
  );

  if (db && db.length > 0) {
    return (
      <div>
      {toggle}
      <ul className="space-y-3">
        {[...db].sort((a, b) => (a.id - b.id) * dir).map((r) => (
          <li key={r.id}>
            <button
              onClick={() => onOpenSentence(r.sentence)}
              className="block w-full rounded-2xl border bg-card p-4 text-left outline-none hover:bg-muted/50 focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              <span className="text-xs font-semibold text-muted-foreground">#{r.id}</span>
              <span lang="ja" className="font-jp block text-xl font-bold">{r.sentence}</span>
              {r.translation && <span className="mt-1 block">{r.translation}</span>}
              <span className="mt-1 block text-xs text-muted-foreground">{timeAgo(new Date(r.createdAt).getTime())}</span>
            </button>
          </li>
        ))}
      </ul>
      </div>
    );
  }

  if (entries.length === 0) {
    return (
      <div className="flex flex-col items-center gap-2 rounded-3xl border border-dashed p-12 text-center">
        <History className="size-8 text-muted-foreground" aria-hidden />
        <p className="font-medium">Chưa có câu nào được phân tích</p>
        <p className="text-sm text-muted-foreground">Các câu bạn phân tích sẽ hiện ở đây.</p>
      </div>
    );
  }
  const sorted = [...entries].sort((a, b) => (a.createdAt - b.createdAt) * dir);
  return (
    <div>
    {toggle}
    <ul className="space-y-3">
      {sorted.map((e) => (
        <li key={e.id} className="group relative rounded-2xl border bg-card hover:bg-muted/50">
          <button
            onClick={() => onSelect(e)}
            className="block w-full rounded-2xl p-4 pr-14 text-left outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            <span lang="ja" className="font-jp block text-xl font-bold">{e.result.items.map((w) => w.surface).join(' ')}</span>
            <span className="block text-sm text-muted-foreground italic">{e.result.items.map((w) => w.surface_romaji).filter(Boolean).join(' ') || e.sentence}</span>
            {e.result.translation && <span className="mt-1 block">{e.result.translation}</span>}
            <span className="mt-1 block text-xs text-muted-foreground">{timeAgo(e.createdAt)} · {e.result.items.length} từ</span>
          </button>
          <button
            aria-label={`Xoá "${e.sentence}" khỏi lịch sử`}
            onClick={() => onRemove(e.id)}
            className="absolute top-3 right-3 rounded-lg p-2 text-muted-foreground outline-none hover:text-destructive focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            <Trash2 className="size-4" />
          </button>
        </li>
      ))}
    </ul>
    </div>
  );
}
