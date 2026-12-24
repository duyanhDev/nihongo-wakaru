export type PosColor = 'teal' | 'blue' | 'purple' | 'coral' | 'amber' | 'gray';
export const POS_COLORS: PosColor[] = ['teal', 'blue', 'purple', 'coral', 'amber', 'gray'];

/** One word-level unit produced by the tokenizer (before the LLM). */
export interface JpToken {
  surface: string; // as written in the (normalized) input
  reading: string; // hiragana reading of the surface
  dictionaryForm: string; // kuromoji basic_form
  pos: string; // kuromoji POS (Japanese), e.g. 動詞
  fallbackColor: PosColor;
}

/** Final API item. */
export interface VocabItem {
  surface: string;
  dictionary_form: string;
  kanji: string | null;
  kana: string;
  romaji: string; // of the dictionary form
  surface_romaji: string; // of the word as it appears in the sentence
  meaning_vi: string;
  part_of_speech: string;
  part_of_speech_color: PosColor;
  grammar_note: string;
  example: string; // short Japanese sentence using the dictionary form
  example_vi: string;
}

export interface ParseResult {
  translation: string; // natural Vietnamese meaning of the whole sentence
  items: VocabItem[];
}
