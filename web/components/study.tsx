'use client';
import { useState } from 'react';
import { Check, RotateCcw, Volume2, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { speak } from '@/lib/speak';
import { wordKey } from '@/lib/saved-words';
import type { VocabItem } from '@/lib/vocab';

const shuffle = <T,>(a: T[]) => {
  const r = [...a];
  for (let i = r.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [r[i], r[j]] = [r[j], r[i]];
  }
  return r;
};
const written = (w: VocabItem) => w.kanji ?? w.kana;

function Done({ title, sub, onAgain }: { title: string; sub: string; onAgain: () => void }) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-3xl border bg-card p-10 text-center">
      <div lang="ja" className="font-jp text-5xl font-black text-primary">よくできました</div>
      <h3 className="text-lg font-semibold">{title}</h3>
      <p className="text-muted-foreground">{sub}</p>
      <Button size="lg" onClick={onAgain} className="mt-2 h-10 px-4"><RotateCcw /> Học lại</Button>
    </div>
  );
}

/** Flip cards. "Chưa nhớ" sends the card to the back of the queue, so the round ends only when every card is known. */
export function Flashcards({ words, onRestart, onReview }: { words: VocabItem[]; onRestart: () => void; onReview?: (w: VocabItem, remember: boolean) => void }) {
  const [queue, setQueue] = useState(() => shuffle(words));
  const [flipped, setFlipped] = useState(false);
  const [known, setKnown] = useState(0);
  const w = queue[0];

  if (!w) return <Done title={`Bạn đã nhớ ${known}/${words.length} từ`} sub="Tất cả thẻ đã được đánh dấu là đã nhớ." onAgain={onRestart} />;

  const next = (remember: boolean) => {
    setFlipped(false);
    onReview?.(w, remember);
    setQueue((q) => (remember ? q.slice(1) : [...q.slice(1), q[0]]));
    if (remember) setKnown((k) => k + 1);
  };

  return (
    <div className="mx-auto max-w-md space-y-5">
      <div className="flex items-center gap-3 text-sm text-muted-foreground">
        <div className="h-2 flex-1 overflow-hidden rounded-full bg-muted" role="progressbar" aria-valuemin={0} aria-valuemax={words.length} aria-valuenow={known}>
          <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${(known / words.length) * 100}%` }} />
        </div>
        {known}/{words.length}
      </div>

      <div className="flip" data-flipped={flipped} data-pos={w.part_of_speech_color}>
        <button
          onClick={() => setFlipped((f) => !f)}
          aria-label={flipped ? 'Lật về mặt trước' : 'Lật xem nghĩa'}
          className="flip-inner relative block h-72 w-full rounded-3xl outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          <div className="flip-face pos-tint absolute inset-0 flex flex-col items-center justify-center gap-3 rounded-3xl border-2">
            <span className="pos-solid rounded-full px-3 py-0.5 text-xs font-semibold">{w.part_of_speech}</span>
            <span lang="ja" className="font-jp text-6xl font-black">{written(w)}</span>
            <span className="text-sm text-muted-foreground">Chạm để xem nghĩa</span>
          </div>
          <div className="flip-face flip-back pos-tint absolute inset-0 flex flex-col items-center justify-center gap-2 rounded-3xl border-2 p-6">
            <span lang="ja" className="font-jp text-2xl font-bold">{w.kana}</span>
            <span className="text-sm italic text-muted-foreground">{w.romaji}</span>
            <span className="mt-2 text-3xl font-bold">{w.meaning_vi}</span>
            {w.example && (
              <p className="mt-2 text-center text-sm">
                <span lang="ja" className="font-jp font-bold">{w.example}</span>
                <span
                  role="button"
                  tabIndex={0}
                  aria-label="Nghe câu ví dụ"
                  onClick={(e) => {
                    e.stopPropagation(); // the card is a flip button
                    speak(w.example!);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      e.stopPropagation();
                      speak(w.example!);
                    }
                  }}
                  className="ml-1 inline-flex rounded-md p-1 align-middle text-muted-foreground hover:text-foreground"
                >
                  <Volume2 className="size-4" />
                </span>
                {w.example_kana && <span lang="ja" className="font-jp block text-muted-foreground">{w.example_kana}</span>}
                {w.example_romaji && <span className="block italic text-muted-foreground">{w.example_romaji}</span>}
                <span className="block text-muted-foreground">{w.example_vi}</span>
              </p>
            )}
          </div>
        </button>
      </div>

      <div className="flex gap-3">
        <Button variant="outline" size="lg" className="h-11 px-3" aria-label="Nghe phát âm" onClick={() => speak(w.kana)}>
          <Volume2 />
        </Button>
        <Button variant="outline" size="lg" className="h-11 flex-1" onClick={() => next(false)}><X /> Chưa nhớ</Button>
        <Button size="lg" className="h-11 flex-1" onClick={() => next(true)}><Check /> Đã nhớ</Button>
      </div>
    </div>
  );
}

const options = (words: VocabItem[], w: VocabItem) =>
  shuffle([w, ...shuffle(words.filter((x) => x.meaning_vi !== w.meaning_vi)).slice(0, 3)]);

/** Pick the right Vietnamese meaning. Needs at least 2 saved words to have something to choose between. */
export function Quiz({ words, onRestart }: { words: VocabItem[]; onRestart: () => void }) {
  const [order] = useState(() => shuffle(words));
  const [i, setI] = useState(0);
  const [opts, setOpts] = useState(() => options(words, order[0]));
  const [picked, setPicked] = useState<string | null>(null);
  const [score, setScore] = useState(0);
  const w = order[i];

  if (!w) return <Done title={`Đúng ${score}/${order.length} câu`} sub={score === order.length ? 'Hoàn hảo!' : 'Lưu thêm từ hoặc luyện lại để nhớ chắc hơn.'} onAgain={onRestart} />;

  const choose = (m: string) => {
    if (picked) return;
    setPicked(m);
    if (m === w.meaning_vi) setScore((s) => s + 1);
  };
  const next = () => {
    setPicked(null);
    setI(i + 1);
    if (order[i + 1]) setOpts(options(words, order[i + 1]));
  };

  return (
    <div className="mx-auto max-w-md space-y-5">
      <p className="text-sm text-muted-foreground">Câu {i + 1}/{order.length}</p>
      <div data-pos={w.part_of_speech_color} className="pos-tint flex flex-col items-center gap-2 rounded-3xl border-2 py-10">
        <span lang="ja" className="font-jp text-6xl font-black">{written(w)}</span>
        <button onClick={() => speak(w.kana)} className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-sm text-muted-foreground outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50">
          <Volume2 className="size-4" /> <span lang="ja">{w.kana}</span> · {w.romaji}
        </button>
      </div>
      <div className="grid gap-2" role="group" aria-label="Chọn nghĩa đúng">
        {opts.map((o) => {
          const right = o.meaning_vi === w.meaning_vi;
          return (
            <button
              key={wordKey(o)}
              onClick={() => choose(o.meaning_vi)}
              disabled={!!picked}
              className={cn(
                'flex items-center justify-between rounded-xl border bg-card px-4 py-3 text-left font-medium outline-none transition-colors focus-visible:ring-3 focus-visible:ring-ring/50',
                !picked && 'hover:bg-muted',
                picked && right && 'border-(--pos-teal) bg-(--pos-teal)/15',
                picked === o.meaning_vi && !right && 'border-destructive bg-destructive/10',
              )}
            >
              {o.meaning_vi}
              {picked && right && <Check className="size-4 text-(--pos-teal)" aria-label="Đáp án đúng" />}
              {picked === o.meaning_vi && !right && <X className="size-4 text-destructive" aria-label="Chọn sai" />}
            </button>
          );
        })}
      </div>
      {picked && <Button size="lg" className="h-11 w-full" onClick={next}>{order[i + 1] ? 'Câu tiếp' : 'Xem kết quả'}</Button>}
    </div>
  );
}
