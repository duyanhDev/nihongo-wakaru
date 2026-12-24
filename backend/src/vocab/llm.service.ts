import { BadGatewayException, Injectable, ServiceUnavailableException } from '@nestjs/common';
import { GoogleGenAI } from '@google/genai';
import { toRomaji } from 'wanakana';
import { JpToken, ParseResult, POS_COLORS, PosColor, VocabItem } from './types';

export const SYSTEM_PROMPT = `Bạn là giáo viên tiếng Nhật cho người Việt mới học.
Bạn nhận một mảng JSON các từ ĐÃ ĐƯỢC TÁCH SẴN bằng tokenizer (surface, reading, dictionary_form, pos).
TUYỆT ĐỐI KHÔNG tách lại, gộp lại, thêm hay bớt từ: trả về đúng số phần tử, đúng thứ tự.

Trả về MỘT object JSON có 2 khóa:
- "translation": nghĩa tiếng Việt tự nhiên, ngắn gọn của CẢ CÂU (ghép các surface theo thứ tự), vd "Xin nói chậm thôi ạ!".
- "words": mảng, mỗi từ là một object gồm:
- "kanji": dạng từ điển viết bằng kanji (vd "話す"); null nếu từ không dùng kanji.
- "kana": dạng từ điển viết bằng hiragana (vd "はなす"; từ katakana giữ katakana).
- "meaning_vi": nghĩa tiếng Việt ngắn gọn, tự nhiên, của DẠNG TỪ ĐIỂN (vd "Nói").
- "part_of_speech": nhãn dễ hiểu cho người học, KHÔNG dùng thuật ngữ ngôn ngữ học khô khan.
  Chỉ chọn: "Trạng từ", "Động từ", "Danh từ", "Tính từ", "Trợ từ", "Cách nói lịch sự".
  Dùng "Cách nói lịch sự" cho kính ngữ/khiêm nhường/trợ động từ lịch sự như ください, ます, です.
- "part_of_speech_color": teal (trạng từ), blue (động từ), coral (danh từ), amber (tính từ),
  gray (trợ từ), purple (kính ngữ / trợ động từ / cách nói lịch sự).
- "grammar_note": 1 câu tiếng Việt dễ hiểu. Nếu surface là biến thể chia của dictionary_form, nói rõ
  nó là dạng gì (vd "Dạng て của 'hanasu', nối với 'kudasai' thành câu nhờ vả lịch sự").
  Nếu không chia, nói ngắn vai trò của từ trong câu.

- "example": 1 câu ví dụ ngắn (trình độ N5-N4) bằng tiếng Nhật, dùng đúng DẠNG TỪ ĐIỂN của từ (vd "友達と話す。").
- "example_vi": nghĩa tiếng Việt của câu ví dụ đó.

Chỉ trả về object JSON thuần, không markdown, không giải thích.`;

@Injectable()
export class LlmService {
  private client?: GoogleGenAI;

  private getClient() {
    if (!process.env.GEMINI_API_KEY) {
      throw new ServiceUnavailableException('Chưa cấu hình GEMINI_API_KEY ở backend.');
    }
    return (this.client ??= new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY }));
  }

  async enrich(tokens: JpToken[]): Promise<ParseResult> {
    const input = tokens.map((t) => ({
      surface: t.surface,
      reading: t.reading,
      dictionary_form: t.dictionaryForm,
      pos: t.pos,
    }));
    let text: string;
    try {
      const res = await this.getClient().models.generateContent({
        model: process.env.LLM_MODEL || 'gemini-2.5-flash',
        contents: JSON.stringify(input),
        config: { systemInstruction: SYSTEM_PROMPT, responseMimeType: 'application/json' },
      });
      text = res.text ?? '';
    } catch (e) {
      if (e instanceof ServiceUnavailableException) throw e;
      throw new BadGatewayException(`Lỗi khi gọi LLM: ${(e as Error).message}`);
    }
    return this.merge(tokens, this.parse(text));
  }

  private parse(text: string): { translation?: unknown; words: any[] } {
    const m = text.match(/\{[\s\S]*\}/); // tolerate stray prose / code fences
    try {
      const obj = JSON.parse(m?.[0] ?? '');
      if (Array.isArray(obj?.words)) return obj;
    } catch {}
    throw new BadGatewayException('LLM trả về dữ liệu không phải JSON hợp lệ.');
  }

  private merge(tokens: JpToken[], { translation, words: llm }: { translation?: unknown; words: any[] }): ParseResult {
    if (llm.length !== tokens.length) {
      throw new BadGatewayException('LLM trả về số từ không khớp với tokenizer.');
    }
    const items = tokens.map((t, i) => {
      const l = llm[i] ?? {};
      const kana = String(l.kana || t.reading);
      const color: PosColor = POS_COLORS.includes(l.part_of_speech_color) ? l.part_of_speech_color : t.fallbackColor;
      return {
        surface: t.surface,
        dictionary_form: t.dictionaryForm,
        kanji: l.kanji ? String(l.kanji) : null,
        kana,
        romaji: toRomaji(kana),
        surface_romaji: toRomaji(t.reading),
        meaning_vi: String(l.meaning_vi ?? ''),
        part_of_speech: String(l.part_of_speech ?? ''),
        part_of_speech_color: color,
        grammar_note: String(l.grammar_note ?? ''),
        example: String(l.example ?? ''),
        example_vi: String(l.example_vi ?? ''),
      };
    });
    return { translation: String(translation ?? ''), items };
  }
}
