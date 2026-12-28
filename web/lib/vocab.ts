export type PosColor = 'teal' | 'blue' | 'purple' | 'coral' | 'amber' | 'gray';

export interface VocabItem {
  surface: string;
  dictionary_form: string;
  kanji: string | null;
  kana: string;
  romaji: string;
  surface_romaji?: string; // optional: words saved before this field existed lack it
  meaning_vi: string;
  part_of_speech: string;
  part_of_speech_color: PosColor;
  grammar_note: string;
  example?: string;
  example_kana?: string; // the example in hiragana only (absent on older words)
  example_romaji?: string; // Hepburn romaji of the example (absent on older words)
  example_vi?: string;
}

export interface ParseResult {
  translation: string;
  items: VocabItem[];
}

const SAMPLE_ITEMS: VocabItem[] = [
  { surface: 'ゆっくり', dictionary_form: 'ゆっくり', kanji: null, kana: 'ゆっくり', romaji: 'yukkuri', meaning_vi: 'Chậm rãi', part_of_speech: 'Trạng từ', part_of_speech_color: 'teal', grammar_note: 'Trạng từ chỉ tốc độ.' },
  { surface: 'はなして', dictionary_form: 'はなす', kanji: '話す', kana: 'はなす', romaji: 'hanasu', meaning_vi: 'Nói', part_of_speech: 'Động từ', part_of_speech_color: 'blue', grammar_note: "Dạng て của 'hanasu', nối với 'kudasai' thành câu nhờ vả lịch sự." },
  { surface: 'ください', dictionary_form: 'くださる', kanji: '下さる', kana: 'くださる', romaji: 'kudasaru', meaning_vi: 'Xin hãy', part_of_speech: 'Cách nói lịch sự', part_of_speech_color: 'purple', grammar_note: 'Đứng sau dạng て để nhờ vả lịch sự.' },
];

// Same-origin: next.config.ts rewrites /api/* to the backend, so cookies and CORS are not involved.
const API = '/api';

export const SAMPLE: ParseResult = {
  translation: 'Xin nói chậm thôi ạ!',
  items: SAMPLE_ITEMS.map((w, i) => ({ ...w, surface_romaji: ['yukkuri', 'hanashite', 'kudasai'][i] })),
};

/** `topicId`: file the sentence under that topic (a sentence already in the catalog moves there). Leave it out to keep things as they are.
 *  `model`: which LLM analyses a new sentence (the server default when left out; ignored for a sentence already in the catalog). */
export async function parseSentence(text: string, topicId?: number, model?: string): Promise<ParseResult> {
  if (process.env.NEXT_PUBLIC_USE_SAMPLE === '1') return SAMPLE;
  const res = await fetch(`${API}/vocab/parse`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text, ...(topicId !== undefined && { topicId }), ...(model && { model }) }),
  });
  const body = await res.json().catch(() => null);
  if (!res.ok) throw new Error(Array.isArray(body?.message) ? body.message[0] : body?.message ?? `Lỗi ${res.status}`);
  return body;
}
