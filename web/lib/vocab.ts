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

// Trailing slashes are stripped: "https://x.app/" + "/vocab" made "//vocab", which Vercel redirects and CORS preflight rejects.
const API = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001').replace(/\/+$/, '');

export const SAMPLE: ParseResult = {
  translation: 'Xin nói chậm thôi ạ!',
  items: SAMPLE_ITEMS.map((w, i) => ({ ...w, surface_romaji: ['yukkuri', 'hanashite', 'kudasai'][i] })),
};

export async function parseSentence(text: string): Promise<ParseResult> {
  if (process.env.NEXT_PUBLIC_USE_SAMPLE === '1') return SAMPLE;
  const res = await fetch(`${API}/vocab/parse`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text }),
  });
  const body = await res.json().catch(() => null);
  if (!res.ok) throw new Error(Array.isArray(body?.message) ? body.message[0] : body?.message ?? `Lỗi ${res.status}`);
  return body;
}

export interface DbSentence {
  id: number;
  sentence: string;
  translation: string;
  createdAt: string;
}

/** Sentences stored in the database, newest id first. Empty when the backend has no DB. */
export async function fetchSentences(): Promise<DbSentence[]> {
  if (process.env.NEXT_PUBLIC_USE_SAMPLE === '1') return [];
  const res = await fetch(`${API}/vocab/sentences`);
  if (!res.ok) throw new Error(`Lỗi ${res.status}`);
  return res.json();
}

export async function saveSentence(sentence: string, translation: string) {
  await fetch(`${API}/vocab/sentences`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ sentence, translation }),
  });
}
