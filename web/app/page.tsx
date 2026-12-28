'use client';
import { useEffect, useRef, useState } from 'react';
import { Library, Monitor, Moon, Sparkles, Sun } from 'lucide-react';
import { useSWRConfig } from 'swr';
import { toast } from 'sonner';
import { AppShell, type View } from '@/components/app-shell';
import { TopicSelect } from '@/components/topic-select';
import { useTopics } from '@/lib/topics';
import { useModels } from '@/lib/models';
import { Dropdown } from '@/components/ui/dropdown';
import { ReviewView } from '@/components/review-view';
import { DialogueView } from '@/components/dialogue-view';
import { CatalogView } from '@/components/catalog-view';
import { CatalogSheet } from '@/components/catalog-sheet';
import { AccountSettings } from '@/components/account-settings';
import { AuditAdmin } from '@/components/audit-admin';
import { RolesAdmin } from '@/components/roles-admin';
import { SavedView } from '@/components/saved-view';
import { AccountButton } from '@/components/account-button';
import { LoginScreen } from '@/components/login-screen';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { VocabDiagram } from '@/components/vocab-diagram';
import { api } from '@/lib/api';
import { canEdit, useUser } from '@/lib/auth';
import { useCatalog, type CatalogEntry } from '@/lib/catalog';
import { useSavedWords, WORDS_KEY } from '@/lib/saved-words';
import { setTheme, useTheme, type Theme } from '@/lib/theme';
import { parseSentence, type ParseResult, type VocabItem } from '@/lib/vocab';

const TITLES: Record<View, [string, string]> = {
  analyze: ['Học tiếng Nhật theo từng từ', 'Hiểu từng từ, nắm vững từng câu.'],
  catalog: ['Danh mục từ vựng', 'Các câu bạn đã phân tích, mới nhất trước.'],
  saved: ['Từ vựng đã lưu', 'Ôn lại bằng danh sách, flashcard hoặc trắc nghiệm.'],
  review: ['Ôn tập', 'Chọn câu theo chủ đề và làm bài trắc nghiệm 4 đáp án.'],
  dialogue: ['Hội thoại', 'Luyện giao tiếp tiếng Nhật qua các câu của một chủ đề.'],
  settings: ['Cài đặt', 'Tuỳ chỉnh giao diện.'],
};

export default function Home() {
  const [view, setView] = useState<View>('analyze');
  const [text, setText] = useState('');
  const [result, setResult] = useState<ParseResult | null>(null);
  // Undo runs long after the click that made it, so it reads the sentence as it is now, not as it was then.
  const resultRef = useRef(result);
  useEffect(() => {
    resultRef.current = result;
  }, [result]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [catalogOpen, setCatalogOpen] = useState(false);
  const catalog = useCatalog();
  const topics = useTopics();
  const [reviewTopic, setReviewTopic] = useState<number | null>(null); // a topic the Ôn tập menu opens with
  const [topicId, setTopicId] = useState<number | null>(null); // where a newly analysed sentence is filed
  const models = useModels();
  const [modelId, setModelId] = useState<string | null>(null); // null = the server default (the first model)
  const saved = useSavedWords();
  const { user, loading: userLoading } = useUser();
  const { mutate } = useSWRConfig();
  const [title, subtitle] = TITLES[view];

  function analyze(e: React.FormEvent) {
    e.preventDefault();
    return run(text, topicId ?? undefined);
  }

  // The server answers a sentence anyone analysed before straight from the catalog, so repeats cost no LLM call.
  async function run(raw: string, topic?: number) {
    setError('');
    setLoading(true);
    try {
      setResult(await parseSentence(raw.trim(), topic, modelId ?? models[0]?.id));
      catalog.refresh(); // a new sentence joins the catalog
      topics.refresh();
    } catch (err) {
      setResult(null);
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }

  function openEntry(e: CatalogEntry) {
    setView('analyze');
    setText(e.sentence);
    window.scrollTo({ top: 0, behavior: 'smooth' });
    return run(e.sentence);
  }

  // Edits are shared by everyone and need an editor role; show the change at once and undo it if the server refuses.
  async function editTranslation(translation: string) {
    if (!result) return;
    const before = result;
    setResult({ ...result, translation });
    try {
      await api('PATCH', '/api/vocab/sentences', { sentence: result.items.map((w) => w.surface).join(''), translation });
      catalog.refresh();
      toast.success('Đã lưu bản dịch.');
    } catch (err) {
      setResult(before);
      toast.error((err as Error).message);
    }
  }

  async function editWord(i: number, w: VocabItem) {
    if (!result) return;
    const before = result;
    const from = before.items[i].surface; // differs from w.surface when the word itself was retyped
    setResult({ ...result, items: result.items.map((x, j) => (j === i ? w : x)) });
    try {
      const saved = await api<{ item: VocabItem }>('PATCH', '/api/vocab/sentences/item', { sentence: before.items.map((x) => x.surface).join(''), index: i, item: w, from });
      // Retyped into a word that already exists: the server keeps that word's data, so show it.
      setResult((r) => r && { ...r, items: r.items.map((x, j) => (j === i ? saved.item : x)) });
      if (from !== w.surface) catalog.refresh(); // the sentence's text changed
      mutate(WORDS_KEY); // saved lists show the edited version
      toast.success('Đã lưu chỉnh sửa.');
    } catch (err) {
      setResult(before);
      toast.error((err as Error).message);
    }
  }

  /**
   * Put a card into the sentence at `index`. Two callers:
   *  - "Thêm từ vào câu" button: the editor types a new word and picks where it goes.
   *  - "Hoàn tác" on the delete toast: puts the removed card back where it was.
   * Example: the sentence is [すみません, ハウス, は] and the editor adds はるさん at index 1
   *          -> [すみません, はるさん, ハウス, は]; the stored sentence text becomes "すみませんはるさんハウスは".
   */
  async function addWord(index: number, item: VocabItem) {
    const before = resultRef.current;
    if (!before) return;
    const sentence = before.items.map((x) => x.surface).join('');
    setResult({ ...before, items: [...before.items.slice(0, index), item, ...before.items.slice(index)] });
    try {
      await api('POST', '/api/vocab/sentences/item', { sentence, index, item });
      catalog.refresh(); // the sentence's text changed
      mutate(WORDS_KEY);
      toast.success('Đã thêm từ vào câu.');
    } catch (err) {
      setResult(before);
      toast.error((err as Error).message);
    }
  }

  /**
   * Remove card `i`. The sentence text is its words joined, so the top line loses that word too.
   * Example: [すみません, はるさん, ハウス] remove i=1 -> [すみません, ハウス]. The toast offers "Hoàn tác",
   * which calls addWord(1, はるさん) and brings it back in the same place.
   */
  async function removeWord(i: number) {
    if (!result) return;
    const before = result;
    const q = new URLSearchParams({ sentence: before.items.map((x) => x.surface).join(''), index: String(i), surface: before.items[i].surface });
    setResult({ ...before, items: before.items.filter((_, j) => j !== i) });
    try {
      await api('DELETE', `/api/vocab/sentences/item?${q}`);
      catalog.refresh(); // the sentence's text changed
      const removed = before.items[i];
      toast.success('Đã xoá từ khỏi câu.', { duration: 8000, action: { label: 'Hoàn tác', onClick: () => addWord(i, removed) } });
    } catch (err) {
      setResult(before);
      toast.error((err as Error).message);
    }
  }

  // The whole app needs an account; wait for the session check first so a signed-in user does not see a flash of this.
  if (userLoading) return null;
  if (!user) return <LoginScreen />;

  return (
    <AppShell view={view} savedCount={saved.words.length} onNavigate={(v) => (setReviewTopic(null), setView(v))}>
      <header className="mb-6 flex items-start justify-between gap-4">
        <div className="border-l-4 border-primary/50 pl-4">
          <h1 className="text-2xl font-bold sm:text-3xl">{title}</h1>
          <p className="mt-1 text-muted-foreground">{subtitle}</p>
        </div>
        {user && (
          <button
            onClick={() => setCatalogOpen(true)}
            aria-label="Xem danh mục từ vựng"
            className="inline-flex h-10 shrink-0 items-center gap-2 rounded-xl border bg-card px-3 text-sm font-medium outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            <Library className="size-4" />
            <span className="hidden sm:inline">Danh mục</span>
          </button>
        )}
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
          {user && (
            <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
              <span>Lưu vào chủ đề:</span>
              <TopicSelect value={topicId} onChange={setTopicId} noneLabel="Không chọn" label="Lưu vào chủ đề" />
              {models.length > 0 && (
                <>
                  <span className="sm:ml-4">Model:</span>
                  <Dropdown label="Model phân tích" className="h-9 w-56 min-w-0" value={modelId ?? models[0].id} onChange={setModelId} options={models.map((m) => ({ value: m.id, label: m.label }))} />
                </>
              )}
            </div>
          )}
          {error && <p role="alert" className="rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive">{error}</p>}
          {result ? (
            <VocabDiagram result={result} onTranslation={editTranslation} onWord={editWord} onRemoveWord={removeWord} onAddWord={addWord} canEdit={canEdit(user)} />
          ) : (
            !error && !loading && <p className="text-muted-foreground">Nhập một câu rồi bấm Phân tích để xem từng từ, cách đọc và nghĩa.</p>
          )}
        </div>
      )}
      {view === 'saved' && <SavedView />}
      {view === 'review' && <ReviewView key={reviewTopic ?? 'all'} initialTopic={reviewTopic} />}
      {view === 'dialogue' && <DialogueView onReordered={() => catalog.refresh()} />}
      {view === 'settings' && <Settings />}

      {view === 'catalog' && <CatalogView catalog={catalog} onSelect={openEntry} onReviewTopic={(id) => (setReviewTopic(id), setView('review'))} />}

      {user && <CatalogSheet open={catalogOpen} onOpenChange={setCatalogOpen} catalog={catalog} onSelect={openEntry} />}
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
    <section className="space-y-6">
      <div className="space-y-3">
        <h2 className="font-semibold">Tài khoản</h2>
        <AccountButton className="max-w-xs" />
        <AccountSettings />
      </div>
      <RolesAdmin />
      <AuditAdmin />
      <div className="space-y-3">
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
      </div>
    </section>
  );
}
