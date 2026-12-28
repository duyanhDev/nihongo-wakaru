import type { ParseResult, VocabItem } from '@/lib/vocab';

/** One thing that can be asked: a word or a whole sentence, with its Japanese, its reading and its Vietnamese meaning. */
export interface Unit {
  key: string;
  kind: 'word' | 'sentence';
  ja: string;
  romaji: string;
  vi: string;
}
export interface Option {
  text: string;
  sub?: string;
}
export interface Question {
  unit: Unit;
  prompt: Option;
  /** Which side is shown as the question: the Japanese (answer in Vietnamese) or the Vietnamese (answer in Japanese). */
  asks: 'ja' | 'vi';
  options: Option[];
  answer: number;
}
/** `ja` = show Japanese, pick the Vietnamese; `vi` = show Vietnamese, pick the Japanese; `mix` = either at random. */
export type Mode = 'ja' | 'vi' | 'mix';

export const MIN_CHOICES = 4;

export const shuffle = <T,>(a: T[]) => {
  const r = [...a];
  for (let i = r.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [r[i], r[j]] = [r[j], r[i]];
  }
  return r;
};

export const wordUnit = (w: VocabItem): Unit => ({ key: `w|${w.surface}|${w.dictionary_form}`, kind: 'word', ja: w.kanji ?? w.kana, romaji: w.romaji, vi: w.meaning_vi });
export const sentenceUnit = (id: number, sentence: string, r: ParseResult): Unit => ({
  key: `s|${id}`,
  kind: 'sentence',
  ja: sentence,
  romaji: r.items.map((i) => i.surface_romaji ?? i.romaji).join(' '),
  vi: r.translation,
});

const side = (u: Unit, s: 'ja' | 'vi'): Option => (s === 'ja' ? { text: u.ja, sub: u.romaji } : { text: u.vi });

/**
 * One 4-choice question per unit. The wrong answers come from `pool` (same kind first) and always differ in text from the right one and from each other.
 * A unit that cannot get 3 different wrong answers, or has nothing to show, is left out.
 */
export function buildQuestions(units: Unit[], pool: Unit[], mode: Mode): Question[] {
  const out: Question[] = [];
  for (const unit of units) {
    const asks = mode === 'mix' ? (Math.random() < 0.5 ? 'ja' : 'vi') : mode;
    const answerSide = asks === 'ja' ? 'vi' : 'ja'; // the question shows one side, the choices show the other
    const right = side(unit, answerSide);
    if (!unit.ja || !unit.vi || !right.text) continue;
    const seen = new Set([right.text]);
    const wrong: Option[] = [];
    const others = pool.filter((p) => p.key !== unit.key);
    for (const p of [...shuffle(others.filter((p) => p.kind === unit.kind)), ...shuffle(others.filter((p) => p.kind !== unit.kind))]) {
      const o = side(p, answerSide);
      if (!o.text || seen.has(o.text)) continue;
      seen.add(o.text);
      wrong.push(o);
      if (wrong.length === MIN_CHOICES - 1) break;
    }
    if (wrong.length < MIN_CHOICES - 1) continue;
    const options = shuffle([right, ...wrong]);
    if (options.some((o) => !o.sub)) for (const o of options) delete o.sub; // a reading on only some choices would point at the answer
    out.push({ unit, prompt: side(unit, asks), asks, options, answer: options.indexOf(right) });
  }
  return shuffle(out);
}
