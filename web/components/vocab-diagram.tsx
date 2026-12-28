'use client';
import { useState, type CSSProperties } from 'react';
import { ArrowDown, BookOpen, Bookmark, Pencil, Plus, Trash2, Volume2 } from 'lucide-react';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { WordEditDialog } from '@/components/word-edit-dialog';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { speak } from '@/lib/speak';
import { useSavedWords } from '@/lib/saved-words';
import type { ParseResult, VocabItem } from '@/lib/vocab';

export const POS_LABEL = {
  teal: 'Trạng từ',
  blue: 'Động từ',
  purple: 'Kính ngữ / trợ động từ',
  coral: 'Danh từ',
  amber: 'Tính từ',
  gray: 'Trợ từ',
} as const;

const BLANK: VocabItem = { surface: '', dictionary_form: '', kanji: null, kana: '', romaji: '', surface_romaji: '', meaning_vi: '', part_of_speech: '', part_of_speech_color: 'gray', grammar_note: '', example: '', example_vi: '' };

const textBtn = 'inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-xs text-muted-foreground outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50';

const iconBtn =
  'inline-flex size-9 items-center justify-center rounded-lg border bg-card text-muted-foreground outline-none transition-colors hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50';

interface Props {
  result: ParseResult;
  onTranslation: (t: string) => void;
  onWord: (index: number, w: VocabItem) => void;
  onRemoveWord: (index: number) => void;
  onAddWord: (index: number, w: VocabItem) => void;
  /** Editors and admins only: the words and translation are shared by everyone. */
  canEdit: boolean;
}

export function VocabDiagram({ result, onTranslation, onWord, onRemoveWord, onAddWord, canEdit }: Props) {
  const { items, translation } = result;
  const [adding, setAdding] = useState(false);
  const sentence = items.map((i) => i.surface).join('');
  // Conjugated words carry the grammar the learner needs; fall back to every note if none conjugate.
  const conjugated = items.filter((i) => i.dictionary_form !== i.surface && i.grammar_note);
  const notes = (conjugated.length ? conjugated : items.filter((i) => i.grammar_note)).slice(0, 2);
  const used = Array.from(new Set(items.map((i) => i.part_of_speech_color)));

  return (
    <div className="space-y-8">
      {/* The sentence, each word underlined in its part-of-speech colour. */}
      <section aria-label="Câu đã phân tích" className="rounded-3xl border bg-card p-5 sm:p-7">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex flex-wrap gap-x-3 gap-y-2">
            {items.map((w, i) => (
              <div key={i} data-pos={w.part_of_speech_color} className="flex flex-col">
                {canEdit ? (
                  /* Editors retype the word right here. Example: "ゆっくり" -> "ゆっくりと": the card, the stored sentence and the line above all follow. */
                  <input
                    key={w.surface}
                    defaultValue={w.surface}
                    lang="ja"
                    aria-label={`Từ trong câu: ${w.surface}`}
                    title="Bấm để sửa từ"
                    size={1}
                    style={{ width: `${Math.max(1, [...w.surface].length) + 0.4}em` }}
                    onInput={(e) => (e.currentTarget.style.width = `${Math.max(1, [...e.currentTarget.value].length) + 0.4}em`)}
                    onBlur={(e) => {
                      const v = e.currentTarget.value.trim();
                      if (!v) return void (e.currentTarget.value = w.surface); // a word cannot be blank: use "Xoá" on its card
                      if (v === w.surface) return;
                      // The dictionary form follows when it was just the written form ("ゆっくり"); conjugated words keep theirs ("はなして" -> 話す).
                      onWord(i, { ...w, surface: v, dictionary_form: w.dictionary_form === w.surface ? v : w.dictionary_form });
                    }}
                    onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
                    className="font-jp max-w-full rounded-md border border-transparent bg-transparent p-0 text-[clamp(1.9rem,5vw,3.2rem)] leading-tight font-bold outline-none hover:border-dashed hover:border-border focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
                  />
                ) : (
                  <span lang="ja" className="font-jp text-[clamp(1.9rem,5vw,3.2rem)] leading-tight font-bold">{w.surface}</span>
                )}
                <span className="mt-1.5 h-1.5 rounded-full bg-(--c)" aria-hidden />
                <input
                  key={w.surface_romaji}
                  defaultValue={w.surface_romaji ?? ''}
                  aria-label={`Romaji của ${w.surface}`}
                  readOnly={!canEdit}
                  title={canEdit ? 'Bấm để sửa romaji' : undefined}
                  size={1}
                  style={{ width: `${Math.max(3, (w.surface_romaji ?? '').length + 1)}ch` }}
                  onInput={(e) => (e.currentTarget.style.width = `${Math.max(3, e.currentTarget.value.length + 1)}ch`)}
                  onBlur={(e) => {
                    const v = e.currentTarget.value.trim();
                    if (v !== (w.surface_romaji ?? '')) onWord(i, { ...w, surface_romaji: v });
                  }}
                  onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
                  className="mt-1 max-w-full rounded-md border border-transparent bg-transparent text-[clamp(1.5rem,4vw,2.6rem)] leading-tight font-medium text-muted-foreground italic outline-none hover:border-dashed hover:border-border read-only:pointer-events-none focus-visible:border-ring focus-visible:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
                />
              </div>
            ))}
          </div>
          <button
            onClick={() => speak(sentence)}
            className="inline-flex h-10 items-center gap-2 rounded-xl border bg-background px-4 text-sm font-medium outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            <Volume2 className="size-4" /> Nghe câu
          </button>
        </div>
        <Translation value={translation} onSave={onTranslation} canEdit={canEdit} />
      </section>

      {/* As many columns as fit (cards stay >= 10.5rem), never more than 6: follows the real width, so opening/closing the sidebar reflows it. */}
      <ol className="grid items-stretch gap-x-3 gap-y-8" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(max(10.5rem, calc((100% - 5 * 0.75rem) / 6)), 1fr))' }}>
        {items.map((w, i) => (
          <li key={i} data-pos={w.part_of_speech_color} className="flex flex-col items-center gap-1.5">
            <span className="pos-tint pos-ink flex flex-col items-center rounded-xl border-2 px-5 py-1.5">
              <span lang="ja" className="font-jp text-xl leading-tight font-bold">{w.surface}</span>
              {w.surface_romaji && <span className="text-xs italic">{w.surface_romaji}</span>}
            </span>
            <ArrowDown className="size-5 text-muted-foreground" aria-hidden />
            <WordCard word={w} onSave={(next) => onWord(i, next)} onRemove={items.length > 1 ? () => onRemoveWord(i) : undefined} canEdit={canEdit} />
          </li>
        ))}
      </ol>

      {/* Editors can put a word back (or add a new one) after deleting a card: pick the place in the dialog. */}
      {canEdit && (
        <div>
          <Button variant="outline" size="lg" onClick={() => setAdding(true)}>
            <Plus /> Thêm từ vào câu
          </Button>
        </div>
      )}
      {adding && (
        <WordEditDialog
          word={BLANK}
          colors={POS_LABEL}
          // [すみません, ハウス] -> ['Đầu câu', 'Sau "すみません"', 'Sau "ハウス"']: option i means "insert at index i".
          places={['Đầu câu', ...items.map((w) => `Sau "${w.surface}"`)]}
          onClose={() => setAdding(false)}
          onSave={(w, at) => {
            onAddWord(at ?? items.length, w);
            setAdding(false);
          }}
        />
      )}

      <section className="flex flex-col gap-3 rounded-2xl border bg-card p-4 sm:flex-row sm:items-center sm:gap-6 sm:p-5">
        <h2 className="flex shrink-0 items-center gap-2 font-semibold">
          <BookOpen className="size-5 text-primary" aria-hidden /> Cấu trúc câu
        </h2>
        <div className="space-y-2 sm:border-l sm:pl-6">
          <div className="flex flex-wrap items-center gap-2">
            {items.map((w, i) => (
              <span key={i} className="flex items-center gap-2">
                {i > 0 && <span className="text-muted-foreground" aria-hidden>+</span>}
                <span data-pos={w.part_of_speech_color} className="pos-tint pos-ink rounded-lg border px-2.5 py-1 text-sm font-medium">
                  {w.part_of_speech}
                </span>
              </span>
            ))}
          </div>
          {notes.map((n) => (
            <p key={n.surface} className="text-sm text-muted-foreground">{n.grammar_note}</p>
          ))}
        </div>
      </section>

      <p className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
        {used.map((c) => (
          <span key={c} data-pos={c} className="flex items-center gap-1.5">
            <span className="pos-solid size-3 rounded-sm" /> {POS_LABEL[c]}
          </span>
        ))}
      </p>
    </div>
  );
}

function WordCard({ word: w, onSave, onRemove, canEdit }: { word: VocabItem; onSave: (w: VocabItem) => void; onRemove?: () => void; canEdit: boolean }) {
  const { isSaved, toggle, canSave } = useSavedWords();
  const [editing, setEditing] = useState(false);
  const [removing, setRemoving] = useState(false);
  const saved = isSaved(w);

  console.log("check", w);

  return (
    <article className="pos-tint @container relative flex w-full min-w-0 flex-1 flex-col gap-3 rounded-2xl border p-3 @[16rem]:p-4">
      <div className="flex justify-end gap-1.5 @[16rem]:absolute @[16rem]:top-3 @[16rem]:right-3">
        <button className={iconBtn} aria-label={`Nghe phát âm ${w.kana}`} onClick={() => speak(w.kana)}>
          <Volume2 className="size-4" />
        </button>
        <button
          className={cn(iconBtn, saved && 'pos-ink', !canSave && 'opacity-50')}
          aria-label={!canSave ? 'Đăng nhập để lưu từ' : saved ? 'Bỏ lưu từ' : 'Lưu từ'}
          title={canSave ? undefined : 'Đăng nhập để lưu từ'}
          disabled={!canSave}
          aria-pressed={saved}
          onClick={() => toggle(w)}
        >
          <Bookmark className={cn('size-4', saved && 'fill-current')} />
        </button>
      </div>
      <div className="@[16rem]:pr-24">
        <div lang="ja" className="font-jp text-2xl leading-tight font-black break-words @[16rem]:text-3xl">{w.kanji ?? w.kana}</div>
        <div className="mt-1 text-sm text-muted-foreground">
          {w.kanji && <span lang="ja">{w.kana} · </span>}
          <span className="italic">{w.romaji}</span>
        </div>
      </div>
      <span className="pos-solid w-fit rounded-full px-3 py-0.5 text-xs font-semibold">{w.part_of_speech}</span>
      <div className="space-y-2 border-t pt-3" style={{ borderColor: 'color-mix(in oklab, var(--c) 25%, transparent)' } as CSSProperties}>
        {/* cards are edited in a dialog: the card is too narrow for all the fields */}
        <>
          <div className="flex flex-wrap items-start justify-between gap-x-2">
            <div className="text-base font-semibold @[16rem]:text-lg">{w.meaning_vi}</div>
            {canEdit && (
              <div className="flex shrink-0 gap-0.5">
                <button onClick={() => setEditing(true)} className={textBtn}>
                  <Pencil className="size-3" /> Sửa
                </button>
                {onRemove && (
                  <button onClick={() => setRemoving(true)} className={cn(textBtn, 'hover:text-destructive')}>
                    <Trash2 className="size-3" /> Xoá
                  </button>
                )}
              </div>
            )}
          </div>
          {w.grammar_note && <p className="text-sm leading-snug text-muted-foreground">{w.grammar_note}</p>}
          {w.dictionary_form !== w.surface && (
            <p className="text-xs text-muted-foreground">
              Dạng gốc: <span lang="ja" className="font-jp font-bold text-foreground">{w.dictionary_form}</span>
            </p>
          )}
          <div className="rounded-xl bg-background/60 p-3">
            <div className="mb-1 flex items-center justify-between">
              <span className="text-xs font-semibold text-muted-foreground">Ví dụ</span>

              {w.example && (
                <button onClick={() => speak(w.example!)} aria-label="Nghe câu ví dụ" className="rounded-md p-1.5 text-muted-foreground outline-none hover:bg-muted hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50">
                  <Volume2 className="size-4" />
                </button>
              )}
            </div>

            {w.example ? (
              <>
                <button onClick={() => speak(w.example!)} lang="ja" className="font-jp text-left text-base font-bold outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50" aria-label="Nghe câu ví dụ">
                  {w.example}
                </button>
                {/* {w.example_kana && <p lang="ja" className="font-jp text-sm text-muted-foreground">{w.example_kana}</p>} */}
                {w.example_romaji && <p className="text-xl text-amber-500 italic ">{w.example_romaji}</p>}
                {w.example_vi && <p className="text-sm text-muted-foreground">{w.example_vi}</p>}
              </>
            ) : (
              <p className="text-sm text-muted-foreground">Chưa có ví dụ.{canEdit && ' Bấm Sửa ở trên để thêm.'}</p>
            )}
          </div>
        </>
      </div>
      {editing && (
        <WordEditDialog
          word={w}
          colors={POS_LABEL}
          onClose={() => setEditing(false)}
          onSave={(next) => {
            onSave(next);
            setEditing(false);
          }}
        />
      )}
      <ConfirmDialog
        open={removing}
        onOpenChange={setRemoving}
        title="Xoá từ khỏi câu?"
        description={`Từ ${w.surface} sẽ bị xoá khỏi câu này, cả câu trong danh mục cũng đổi theo. Từ vẫn còn trong các câu khác.`}
        confirmLabel="Xoá từ"
        onConfirm={() => onRemove?.()}
      />
    </article>
  );
}

const field = 'h-9 w-full rounded-lg border bg-card px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50';

/** Whole-sentence meaning, click to edit; Enter or leaving the field saves, Esc cancels. */
function Translation({ value, onSave, canEdit }: { value: string; onSave: (t: string) => void; canEdit: boolean }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);
  const done = (save: boolean) => {
    if (save) onSave(draft.trim());
    setEditing(false);
  };
  if (editing) {
    return (
      <input
        autoFocus
        aria-label="Nghĩa của câu"
        className={cn(field, 'mt-3 h-11 text-base')}
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={() => done(true)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') done(true);
          if (e.key === 'Escape') done(false);
        }}
      />
    );
  }
  return (
    <p className="mt-3 flex items-start gap-2 border-l-2 border-primary/40 pl-3 text-lg">
      <span className={cn('flex-1', !value && 'text-muted-foreground')}>{value || 'Chưa có nghĩa của câu.'}</span>
      {canEdit && (
        <button
          onClick={() => {
            setDraft(value);
            setEditing(true);
          }}
          aria-label="Sửa nghĩa của câu"
          className="rounded-md p-1.5 text-muted-foreground outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          <Pencil className="size-4" />
        </button>
      )}
    </p>
  );
}
