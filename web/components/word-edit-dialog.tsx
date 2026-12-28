'use client';
import { Dialog } from '@base-ui/react/dialog';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import type { PosColor, VocabItem } from '@/lib/vocab';

const field = 'h-9 w-full rounded-lg border bg-card px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50';

function Field({ label, className, children }: { label: string; className?: string; children: React.ReactNode }) {
  return (
    <label className={cn('block space-y-1 text-xs font-medium text-muted-foreground', className)}>
      {label}
      {children}
    </label>
  );
}

interface Props {
  word: VocabItem;
  colors: Record<PosColor, string>;
  /**
   * `index` is only given in add mode: where in the sentence the new card goes.
   * Example: places = ['Đầu câu', 'Sau "すみません"', 'Sau "ハウス"'] and the editor picks 'Sau "すみません"' -> index 1.
   */
  onSave: (w: VocabItem, index?: number) => void;
  onClose: () => void;
  /** Add mode: `surface` is editable and the card's place in the sentence is chosen from `places`. */
  places?: string[];
}

/** Every field of a card in one dialog. The word as written in the sentence (`surface`) stays fixed: it is the sentence itself. */
export function WordEditDialog({ word, colors, onSave, onClose, places }: Props) {
  const adding = !!places;
  // Position as an index into the sentence's words (0 = first). Default: the end, i.e. after the last word.
  const [at, setAt] = useState(places ? places.length - 1 : 0);
  const [v, setV] = useState({
    surface: word.surface,
    dictionary_form: word.dictionary_form,
    kanji: word.kanji ?? '',
    kana: word.kana,
    romaji: word.romaji,
    surface_romaji: word.surface_romaji ?? '',
    part_of_speech: word.part_of_speech,
    part_of_speech_color: word.part_of_speech_color,
    meaning_vi: word.meaning_vi,
    grammar_note: word.grammar_note,
    example: word.example ?? '',
    example_kana: word.example_kana ?? '',
    example_romaji: word.example_romaji ?? '',
    example_vi: word.example_vi ?? '',
  });
  const bind = (k: keyof typeof v) => ({ value: v[k], onChange: (e: { target: { value: string } }) => setV((s) => ({ ...s, [k]: e.target.value })) });

  return (
    <Dialog.Root open onOpenChange={(o) => !o && onClose()}>
      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 z-40 bg-foreground/40" />
        <Dialog.Popup className="fixed top-1/2 left-1/2 z-50 max-h-[calc(100dvh-2rem)] w-[min(40rem,calc(100vw-2rem))] -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-3xl border bg-card p-6 shadow-xl outline-none">
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              const surface = v.surface.trim() || word.surface;
              onSave({
                ...word,
                surface,
                dictionary_form: v.dictionary_form.trim() || surface,
                kanji: v.kanji.trim() || null,
                kana: v.kana.trim(),
                romaji: v.romaji.trim(),
                surface_romaji: v.surface_romaji.trim(),
                part_of_speech: v.part_of_speech.trim(),
                part_of_speech_color: v.part_of_speech_color,
                meaning_vi: v.meaning_vi.trim(),
                grammar_note: v.grammar_note.trim(),
                example: v.example.trim(),
                example_kana: v.example_kana.trim(),
                example_romaji: v.example_romaji.trim(),
                example_vi: v.example_vi.trim(),
              }, adding ? at : undefined);
            }}
          >
            <Dialog.Title className="text-lg font-semibold">
              {adding ? 'Thêm từ vào câu' : <>Sửa từ <span lang="ja" className="font-jp font-black">{word.surface}</span></>}
            </Dialog.Title>
            <Dialog.Description className="text-sm text-muted-foreground">Bản lưu áp dụng cho mọi câu có từ này và mọi người dùng.</Dialog.Description>

            <div className="grid gap-3 sm:grid-cols-2">
              {adding && (
                <>
                  <Field label="Từ trong câu"><input required autoFocus lang="ja" className={cn(field, 'font-jp')} {...bind('surface')} /></Field>
                  <Field label="Vị trí">
                    <select className={field} value={at} onChange={(e) => setAt(Number(e.target.value))}>
                      {places.map((p, i) => (
                        <option key={i} value={i}>{p}</option>
                      ))}
                    </select>
                  </Field>
                </>
              )}
              <Field label="Dạng gốc"><input required lang="ja" className={cn(field, 'font-jp')} {...bind('dictionary_form')} /></Field>
              <Field label="Kanji"><input lang="ja" className={cn(field, 'font-jp')} {...bind('kanji')} /></Field>
              <Field label="Cách đọc (kana)"><input required lang="ja" className={cn(field, 'font-jp')} {...bind('kana')} /></Field>
              <Field label="Romaji của dạng gốc"><input className={field} {...bind('romaji')} /></Field>
              <Field label="Romaji trong câu"><input className={field} {...bind('surface_romaji')} /></Field>
              <Field label="Loại từ"><input required className={field} {...bind('part_of_speech')} /></Field>
              <Field label="Màu nhóm từ">
                <select className={field} {...bind('part_of_speech_color')}>
                  {(Object.keys(colors) as PosColor[]).map((c) => (
                    <option key={c} value={c}>{colors[c]}</option>
                  ))}
                </select>
              </Field>
              <Field label="Nghĩa"><input required className={field} {...bind('meaning_vi')} /></Field>
              <Field label="Giải thích (dạng chia, ngữ pháp)" className="sm:col-span-2"><textarea rows={3} className={cn(field, 'h-auto py-1.5')} {...bind('grammar_note')} /></Field>
              <Field label="Câu ví dụ (tiếng Nhật)"><input lang="ja" className={cn(field, 'font-jp')} placeholder="例: 友達と話す。" {...bind('example')} /></Field>
              <Field label="Cách đọc câu ví dụ (hiragana)"><input lang="ja" className={cn(field, 'font-jp')} placeholder="例: ともだちとはなす。" {...bind('example_kana')} /></Field>
              <Field label="Romaji câu ví dụ"><input className={field} placeholder="ví dụ: tomodachi to hanasu" {...bind('example_romaji')} /></Field>
              <Field label="Nghĩa của câu ví dụ"><input className={field} {...bind('example_vi')} /></Field>
            </div>

            <div className="flex justify-end gap-2">
              <Dialog.Close render={<Button type="button" variant="outline" />}>Huỷ</Dialog.Close>
              <Button type="submit">{adding ? 'Thêm từ' : 'Lưu'}</Button>
            </div>
          </form>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
