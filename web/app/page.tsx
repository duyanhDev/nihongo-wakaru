'use client';
import { useState } from 'react';
import { History, Monitor, Moon, Sparkles, Sun } from 'lucide-react';
import { AppShell, type View } from '@/components/app-shell';
import { HistoryView } from '@/components/history-view';
import { HistorySheet } from '@/components/history-sheet';
import { SavedView } from '@/components/saved-view';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { VocabDiagram } from '@/components/vocab-diagram';
import { useSavedWords } from '@/lib/saved-words';
import { applyBank, remember, updateInBank } from '@/lib/word-bank';
import { setTheme, useTheme, type Theme } from '@/lib/theme';
import { sentenceKey, useVocabHistory, type HistoryEntry } from '@/lib/vocab-history';
import { parseSentence, type ParseResult, type VocabItem } from '@/lib/vocab';

const TITLES: Record<View, [string, string]> = {
  analyze: ['Học tiếng Nhật theo từng từ', 'Hiểu từng từ, nắm vững từng câu.'],
  history: ['Lịch sử học tập', 'Các câu đã phân tích, xếp theo id.'],
  saved: ['Từ vựng đã lưu', 'Ôn lại bằng danh sách, flashcard hoặc trắc nghiệm.'],
  settings: ['Cài đặt', 'Tuỳ chỉnh giao diện.'],
};

export default function Home() {
  const [view, setView] = useState<View>('analyze');
  const [text, setText] = useState('Yukkuri hanashite kudasai');
  const [result, setResult] = useState<ParseResult | null>(null);
  const [shown, setShown] = useState(''); // the sentence `result` belongs to, even if the input box changes
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const history = useVocabHistory();
  const saved = useSavedWords();
  const [title, subtitle] = TITLES[view];

  function analyze(e: React.FormEvent) {
    e.preventDefault();
    return run(text);
  }

  async function run(raw: string) {
    const q = raw.trim();
    setError('');
    // Seen before: reuse the stored result (with the learner's edits) instead of calling the API again.
    // Entries saved without a translation are from before that existed, so those are fetched afresh.
    const hit = history.entries.find((h) => sentenceKey(h.sentence) === sentenceKey(q) && h.result.translation);
    if (hit) {
      const r = { ...hit.result, items: applyBank(hit.result.items) };
      setResult(r);
      setShown(hit.sentence);
      history.add(hit.sentence, r);
      return;
    }
    setLoading(true);
    try {
      const fetched = await parseSentence(q);
      const r = { ...fetched, items: applyBank(fetched.items) }; // known words keep their earlier data
      remember(r.items);
      setResult(r);
      setShown(q);
      history.add(q, r);
    } catch (err) {
      setResult(null);
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }

  function openEntry(e: HistoryEntry) {
    setView('analyze');
    setText(e.sentence);
    setResult({ ...e.result, items: applyBank(e.result.items) });
    setShown(e.sentence);
    setError('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function editTranslation(translation: string) {
    if (!result) return;
    const r = { ...result, translation };
    setResult(r);
    history.patch(shown, r);
  }

  function editWord(i: number, w: VocabItem) {
    if (!result) return;
    const r = { ...result, items: result.items.map((x, j) => (j === i ? w : x)) };
    setResult(r);
    history.patch(shown, r);
    updateInBank(w);
    saved.update(w);
  }

  return (
    <AppShell view={view} savedCount={saved.words.length} onNavigate={setView}>
      <header className="mb-6 flex items-start justify-between gap-4">
        <div className="border-l-4 border-primary/50 pl-4">
          <h1 className="text-2xl font-bold sm:text-3xl">{title}</h1>
          <p className="mt-1 text-muted-foreground">{subtitle}</p>
        </div>
        <button
          onClick={() => setHistoryOpen(true)}
          aria-label="Xem lịch sử đã phân tích"
          className="inline-flex h-10 shrink-0 items-center gap-2 rounded-xl border bg-card px-3 text-sm font-medium outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          <History className="size-4" />
          <span className="hidden sm:inline">Lịch sử</span>
          {history.entries.length > 0 && <span className="rounded-full bg-primary px-2 text-xs text-primary-foreground">{history.entries.length}</span>}
        </button>
      </header>

      {view === 'analyze' && (
        <div className="space-y-8">
          <form onSubmit={analyze} className="flex gap-2">
            <Input
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Romaji, kana hoặc kanji: ゆっくり話してください"
              aria-label="Câu tiếng Nhật"
              className="h-12 rounded-xl bg-card px-4 text-base"
            />
            <Button type="submit" disabled={loading} className="h-12 rounded-xl px-5 text-base">
              <Sparkles /> {loading ? 'Đang phân tích…' : 'Phân tích'}
            </Button>
          </form>
          {error && <p role="alert" className="rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive">{error}</p>}
          {result ? (
            <VocabDiagram result={result} onTranslation={editTranslation} onWord={editWord} />
          ) : (
            !error && !loading && <p className="text-muted-foreground">Nhập một câu rồi bấm Phân tích để xem từng từ, cách đọc và nghĩa.</p>
          )}
        </div>
      )}
      {view === 'saved' && <SavedView />}
      {view === 'settings' && <Settings />}

      {view === 'history' && (
        <HistoryView entries={history.entries} onSelect={openEntry} onRemove={history.remove}
          onOpenSentence={(s) => {
            setView('analyze');
            setText(s);
            run(s);
          }}
        />
      )}

      <HistorySheet
        open={historyOpen}
        onOpenChange={setHistoryOpen}
        entries={history.entries}
        onSelect={openEntry}
        onRemove={history.remove}
        onClear={history.clear}
      />
    </AppShell>
  );
}

const THEMES: { id: Theme; label: string; icon: typeof Sun }[] = [
  { id: 'light', label: 'Sáng', icon: Sun },
  { id: 'dark', label: 'Tối', icon: Moon },
  { id: 'system', label: 'Theo hệ thống', icon: Monitor },
];

function Settings() {
  const theme = useTheme();
  return (
    <section className="space-y-3">
      <h2 className="font-semibold">Giao diện</h2>
      <div role="radiogroup" aria-label="Giao diện" className="flex flex-wrap gap-2">
        {THEMES.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            role="radio"
            aria-checked={theme === id}
            onClick={() => setTheme(id)}
            className="inline-flex h-11 items-center gap-2 rounded-xl border bg-card px-4 text-sm font-medium outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 aria-checked:border-primary aria-checked:bg-primary aria-checked:text-primary-foreground"
          >
            <Icon className="size-4" /> {label}
          </button>
        ))}
      </div>
    </section>
  );
}
