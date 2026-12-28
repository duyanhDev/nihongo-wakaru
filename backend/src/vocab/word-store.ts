import { Prisma, Word } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { VocabItem } from './types';

export const json = (v: unknown) => v as Prisma.InputJsonValue;
export const wordKey = (w: { surface: string; dictionary_form: string }) => `${w.surface}|${w.dictionary_form}`;
export const wordWhere = (w: { surface: string; dictionary_form: string }) => ({
  surface_dictionaryForm: { surface: w.surface, dictionaryForm: w.dictionary_form },
});

export const wordCols = (w: VocabItem) => ({
  surface: w.surface,
  dictionaryForm: w.dictionary_form,
  kanji: w.kanji,
  kana: w.kana,
  romaji: w.romaji,
  meaningVi: w.meaning_vi,
  partOfSpeech: w.part_of_speech,
  grammarNote: w.grammar_note,
});

/**
 * A stored word from before the example had its reading keeps its own text, but takes the whole example (kanji, hiragana, romaji, meaning)
 * from a fresh analysis, so the four always belong together. Returns `stored` itself when there is nothing to add.
 */
export function fillExample(stored: VocabItem, fresh: VocabItem): VocabItem {
  if (stored.example_kana || !fresh.example_kana) return stored;
  const { example, example_kana, example_romaji, example_vi } = fresh;
  return { ...stored, example, example_kana, example_romaji, example_vi };
}

/** The shared `words` row: created on first sight, otherwise only filled in (`data` missing, or the example's reading missing); edits are `editWord`. */
export async function ensureWord(prisma: PrismaService, w: VocabItem) {
  const row = await prisma.word.upsert({ where: wordWhere(w), create: { ...wordCols(w), data: json(w) }, update: {} });
  const stored = row.data as unknown as VocabItem | null;
  const data = stored ? fillExample(stored, w) : w;
  if (data !== stored) await prisma.word.update({ where: { id: row.id }, data: { data: json(data) } });
  return row;
}

/** Latest full version of a word. Rows from before `data` existed only have the columns, which lack colour and examples. */
export const wordItem = (r: Word): VocabItem =>
  (r.data as unknown as VocabItem | null) ?? {
    surface: r.surface,
    dictionary_form: r.dictionaryForm,
    kanji: r.kanji,
    kana: r.kana,
    romaji: r.romaji,
    surface_romaji: r.romaji,
    meaning_vi: r.meaningVi,
    part_of_speech: r.partOfSpeech,
    part_of_speech_color: 'gray',
    grammar_note: r.grammarNote ?? '',
    example: '',
    example_vi: '',
  };
