'use client';
import { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Check, RotateCcw, Volume2, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { CatalogEntry } from '@/lib/catalog';
import { speak } from '@/lib/speak';
import { buildQuestions, sentenceUnit, wordUnit, type Mode, type Unit } from '@/lib/review';
import { parseSentence, type ParseResult } from '@/lib/vocab';
import { cn } from '@/lib/utils';

const MODES: { id: Mode; label: string; hint: string }[] = [
  { id: 'ja', label: 'Hiện tiếng Nhật', hint: 'Câu hỏi là tiếng Nhật kèm phiên âm, chọn nghĩa tiếng Việt' },
  { id: 'vi', label: 'Hiện tiếng Việt', hint: 'Câu hỏi là tiếng Việt, chọn đáp án tiếng Nhật' },
  { id: 'mix', label: 'Trộn lẫn', hint: 'Lúc hỏi tiếng Nhật, lúc hỏi tiếng Việt' },
];

interface Loaded {
  entry: CatalogEntry;
  result: ParseResult;
  sentence: Unit;
  words: Unit[];
}

/** From the sentences the user ticked in the catalog: pick the sentences and words to practise, then answer 4-choice questions. */
/**
 * `extra`: other catalog sentences that are not being practised; they only supply wrong answers (their readings are not loaded, so no choice shows one).
 * Words start switched off: a quiz is made of the whole sentences until the user turns words on.
 */
export function ReviewFlow({ entries, extra = [], onClose }: { entries: CatalogEntry[]; extra?: CatalogEntry[]; onClose: () => void }) {
  const [loaded, setLoaded] = useState<Loaded[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [off, setOff] = useState<Set<string>>(new Set()); // units the user switched off; everything starts on
  const [mode, setMode] = useState<Mode>('mix');
  const [round, setRound] = useState(0);
  const [playing, setPlaying] = useState(false);

  // The server answers from the user's own catalog here (no LLM call), so these are their edited words.
  useEffect(() => {
    let live = true;
    Promise.all(entries.map((entry) => parseSentence(entry.sentence).then((result) => ({ entry, result }))))
      .then((rows) => {
        if (!live) return;
        setOff(new Set(rows.flatMap(({ result }) => result.items.map((w) => wordUnit(w).key))));
        setLoaded(rows.map(({ entry, result }) => ({ entry, result, sentence: sentenceUnit(entry.id, entry.sentence, result), words: result.items.map(wordUnit) })));
      })
      .catch((e: Error) => live && setError(e.message));
    return () => void (live = false);
  }, [entries]);

  const pool = useMemo(() => {
    const m = new Map<string, Unit>();
    for (const l of loaded ?? []) for (const u of [l.sentence, ...l.words]) m.set(u.key, u);
    for (const e of extra) if (!m.has(`s|${e.id}`)) m.set(`s|${e.id}`, { key: `s|${e.id}`, kind: 'sentence', ja: e.sentence, romaji: '', vi: e.translation });
    return [...m.values()];
  }, [loaded, extra]);
  const chosen = useMemo(() => pool.filter((u) => !off.has(u.key)), [pool, off]);
  // `round` is a dependency so "Làm lại" reshuffles; the count shown on the button is the quiz that will be played.
  const questions = useMemo(() => buildQuestions(chosen, pool, mode), [chosen, pool, mode, round]); // eslint-disable-line react-hooks/exhaustive-deps

  const toggle = (key: string) =>
    setOff((o) => {
      const n = new Set(o);
      if (!n.delete(key)) n.add(key);
      return n;
    });

  if (error) return <Notice onClose={onClose}>Không tải được các câu đã chọn: {error}</Notice>;
  if (!loaded) return <p className="text-muted-foreground">Đang chuẩn bị bài ôn tập…</p>;
  if (playing)
    return <Quiz key={round} questions={questions} onAgain={() => setRound((r) => r + 1)} onBack={() => setPlaying(false)} onClose={onClose} />;

  return (
    <div className="space-y-6">
      <button onClick={onClose} className="inline-flex items-center gap-1.5 text-sm text-muted-foreground outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50">
        <ArrowLeft className="size-4" /> Chọn lại câu
      </button>
      <div>
        <h2 className="text-lg font-semibold">Tạo bài ôn tập</h2>
        <p className="text-sm text-muted-foreground">Mặc định ôn cả câu. Muốn ôn thêm từ riêng lẻ thì bấm vào từ để bật. Mỗi mục là một câu hỏi 4 đáp án.</p>
      </div>

      <ul className="space-y-3">
        {loaded.map(({ entry, sentence, words }) => (
          <li key={entry.id} className="space-y-3 rounded-2xl border bg-card p-4">
            <Chip on={!off.has(sentence.key)} onClick={() => toggle(sentence.key)} wide>
              <span lang="ja" className="font-jp font-bold">{sentence.ja}</span>
              <span className="block text-xs font-normal opacity-80">{sentence.vi}</span>
            </Chip>
            <div className="flex flex-wrap gap-2">
              {words.map((w) => (
                <Chip key={w.key} on={!off.has(w.key)} onClick={() => toggle(w.key)}>
                  <span lang="ja" className="font-jp font-bold">{w.ja}</span>
                  <span className="block text-xs font-normal opacity-80">{w.vi}</span>
                </Chip>
              ))}
            </div>
          </li>
        ))}
      </ul>

      <div role="radiogroup" aria-label="Kiểu câu hỏi" className="grid gap-2 sm:grid-cols-3">
        {MODES.map((m) => (
          <button
            key={m.id}
            role="radio"
            aria-checked={mode === m.id}
            onClick={() => setMode(m.id)}
            className="rounded-xl border bg-card p-3 text-left outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 aria-checked:border-primary aria-checked:bg-primary/10"
          >
            <span className="block text-sm font-semibold">{m.label}</span>
            <span className="block text-xs text-muted-foreground">{m.hint}</span>
          </button>
        ))}
      </div>

      {chosen.length > questions.length && (
        <p className="text-sm text-muted-foreground">
          {chosen.length - questions.length} mục bị bỏ qua vì không đủ 3 đáp án sai khác nhau. Chọn thêm câu từ danh mục để có nhiều lựa chọn hơn.
        </p>
      )}
      <Button size="lg" className="h-11" disabled={!questions.length} onClick={() => setPlaying(true)}>
        {questions.length ? `Bắt đầu (${questions.length} câu hỏi)` : 'Cần ít nhất 4 mục khác nhau'}
      </Button>
    </div>
  );
}

function Chip({ on, onClick, wide, children }: { on: boolean; onClick: () => void; wide?: boolean; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={cn(
        'rounded-xl border px-3 py-2 text-left outline-none focus-visible:ring-3 focus-visible:ring-ring/50',
        wide && 'block w-full',
        on ? 'border-primary bg-primary/10' : 'bg-background text-muted-foreground line-through',
      )}
    >
      {children}
    </button>
  );
}

/** A speaker button. `span` form is for use inside another button (a button in a button is invalid); it stops the click from choosing the answer. */
function Speak({ text, inside }: { text: string; inside?: boolean }) {
  const cls = 'inline-flex shrink-0 rounded-md p-1.5 text-muted-foreground outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50';
  const say = (e: React.SyntheticEvent) => {
    e.stopPropagation();
    speak(text);
  };
  if (!inside)
    return (
      <button type="button" onClick={say} aria-label="Nghe phát âm" className={cls}>
        <Volume2 className="size-5" />
      </button>
    );
  return (
    <span
      role="button"
      tabIndex={0}
      aria-label="Nghe phát âm"
      onClick={say}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          say(e);
        }
      }}
      className={cls}
    >
      <Volume2 className="size-4" />
    </span>
  );
}

function Notice({ onClose, children }: { onClose: () => void; children: React.ReactNode }) {
  return (
    <div className="space-y-3">
      <p role="alert" className="text-destructive">{children}</p>
      <Button variant="outline" onClick={onClose}>Quay lại</Button>
    </div>
  );
}

function Quiz({ questions, onAgain, onBack, onClose }: { questions: ReturnType<typeof buildQuestions>; onAgain: () => void; onBack: () => void; onClose: () => void }) {
  const [i, setI] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [wrong, setWrong] = useState<typeof questions>([]);
  const q = questions[i];

  if (!q)
    return (
      <div className="mx-auto max-w-xl space-y-5">
        <div className="flex flex-col items-center gap-2 rounded-3xl border bg-card p-8 text-center">
          <div lang="ja" className="font-jp text-4xl font-black text-primary">おつかれさま</div>
          <h3 className="text-lg font-semibold">Đúng {questions.length - wrong.length}/{questions.length} câu</h3>
          <p className="text-muted-foreground">{wrong.length === 0 ? 'Hoàn hảo!' : 'Xem lại những câu sai bên dưới.'}</p>
        </div>
        {wrong.length > 0 && (
          <ul className="space-y-2 text-sm">
            {wrong.map((w) => (
              <li key={w.unit.key} className="rounded-xl border bg-card p-3">
                <span lang="ja" className="font-jp font-bold">{w.unit.ja}</span> <span className="text-muted-foreground">({w.unit.romaji})</span> <Speak text={w.unit.ja} />
                <span className="block">{w.unit.vi}</span>
              </li>
            ))}
          </ul>
        )}
        <div className="flex flex-wrap gap-2">
          <Button onClick={onAgain} className="h-10"><RotateCcw /> Làm lại</Button>
          <Button variant="outline" onClick={onBack} className="h-10">Chọn lại câu</Button>
          <Button variant="outline" onClick={onClose} className="h-10">Quay lại</Button>
        </div>
      </div>
    );

  const choose = (n: number) => {
    if (picked !== null) return;
    setPicked(n);
    if (n !== q.answer) setWrong((w) => [...w, q]);
  };
  const next = () => {
    setPicked(null);
    setI(i + 1);
  };

  return (
    <div className="mx-auto max-w-xl space-y-5">
      <div className="flex items-center gap-3 text-sm text-muted-foreground">
        <div className="h-2 flex-1 overflow-hidden rounded-full bg-muted" role="progressbar" aria-valuemin={0} aria-valuemax={questions.length} aria-valuenow={i}>
          <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${(i / questions.length) * 100}%` }} />
        </div>
        {i + 1}/{questions.length}
      </div>
      <div className="flex flex-col items-center gap-2 rounded-3xl border-2 bg-card px-6 py-10 text-center">
        <span className="text-xs font-semibold text-muted-foreground">{q.asks === 'ja' ? 'Nghĩa tiếng Việt của' : 'Tiếng Nhật của'}</span>
        <span lang={q.asks === 'ja' ? 'ja' : 'vi'} className={cn('font-bold', q.asks === 'ja' ? 'font-jp text-3xl sm:text-4xl' : 'text-2xl')}>{q.prompt.text}</span>
        {q.prompt.sub && <span className="text-sm italic text-muted-foreground">{q.prompt.sub}</span>}
        {/* A Vietnamese question has its Japanese answer read out only after answering, or the sound would give it away. */}
        {(q.asks === 'ja' || picked !== null) && <Speak text={q.unit.ja} />}
      </div>
      <div className="grid gap-2" role="group" aria-label="Chọn đáp án đúng">
        {q.options.map((o, n) => {
          const right = n === q.answer;
          return (
            <button
              key={n}
              onClick={() => choose(n)}
              aria-disabled={picked !== null} // not `disabled`: the speaker inside must stay clickable
              className={cn(
                'flex items-center justify-between gap-3 rounded-xl border bg-card px-4 py-3 text-left outline-none transition-colors focus-visible:ring-3 focus-visible:ring-ring/50',
                picked === null && 'hover:bg-muted',
                picked !== null && right && 'border-(--pos-teal) bg-(--pos-teal)/15',
                picked === n && !right && 'border-destructive bg-destructive/10',
              )}
            >
              <span>
                <span className="mr-2 font-semibold text-muted-foreground">{'ABCD'[n]}.</span>
                <span lang={q.asks === 'ja' ? 'vi' : 'ja'} className={cn('font-medium', q.asks === 'vi' && 'font-jp')}>{o.text}</span>
                {o.sub && <span className="block pl-6 text-xs italic text-muted-foreground">{o.sub}</span>}
              </span>
              <span className="flex shrink-0 items-center gap-1">
                {q.asks === 'vi' && <Speak text={o.text} inside />}
              {picked !== null && right && <Check className="size-4 shrink-0 text-(--pos-teal)" aria-label="Đáp án đúng" />}
              {picked === n && !right && <X className="size-4 shrink-0 text-destructive" aria-label="Chọn sai" />}
              </span>
            </button>
          );
        })}
      </div>
      {picked !== null && <Button size="lg" className="h-11 w-full" onClick={next}>{questions[i + 1] ? 'Câu tiếp' : 'Xem kết quả'}</Button>}
    </div>
  );
}
