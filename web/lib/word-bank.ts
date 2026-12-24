import { wordKey } from '@/lib/saved-words';
import type { VocabItem } from '@/lib/vocab';

// Every word the learner has analysed, including their edits. A word seen before is reused as stored,
// so it is never duplicated and edits follow it into new sentences.
const KEY = 'word-bank';
type Bank = Record<string, VocabItem>;

const load = (): Bank => {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '{}') ?? {};
  } catch {
    return {};
  }
};
const save = (b: Bank) => {
  try {
    localStorage.setItem(KEY, JSON.stringify(b));
  } catch {
    // storage full or unavailable: the words still work, they just won't be reused
  }
};

/** Swap in the stored version of every word we already know. */
export const applyBank = (items: VocabItem[]) => {
  const b = load();
  return items.map((w) => b[wordKey(w)] ?? w);
};

/** Store words we have not seen yet; known words are left untouched. */
export function remember(items: VocabItem[]) {
  const b = load();
  for (const w of items) b[wordKey(w)] ??= w;
  save(b);
}

/** Store an edited word, replacing the old version. */
export function updateInBank(w: VocabItem) {
  save({ ...load(), [wordKey(w)]: w });
}
