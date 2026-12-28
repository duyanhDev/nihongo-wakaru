import { BadGatewayException, BadRequestException, Injectable, ServiceUnavailableException } from '@nestjs/common';
import { GoogleGenAI } from '@google/genai';
import { toHiragana, toRomaji } from 'wanakana';
import { ParseResult, POS_COLORS, PosColor } from './types';

export const SYSTEM_PROMPT = `Bạn là giáo viên tiếng Nhật cho người Việt mới học.
Bạn nhận MỘT câu tiếng Nhật nguyên bản của người dùng (có thể viết bằng romaji, kana hoặc kanji, có thể có dấu câu).
Nhiệm vụ: tự tách câu thành các CỤM TỪ có nghĩa để học, rồi phân tích ngữ pháp và nghĩa từng cụm.

Quy tắc tách cụm:
- Một cụm = một đơn vị học: từ vựng (danh từ, động từ đã chia, tính từ...) hoặc một cấu trúc ngữ pháp đi liền nhau.
- Gộp các thành phần ngữ pháp luôn đi cùng nhau thành MỘT cụm, đừng tách rời: động từ + て/で + ください/いる...,
  động từ/tính từ + ます/ない/た..., danh từ + なの/なので/だ/です, ...
- Bỏ dấu câu. Ghép "surface" của tất cả cụm theo thứ tự phải ra đúng câu tiếng Nhật (không dấu câu, không khoảng trắng).
  Nếu đầu vào là romaji, hãy viết "surface" bằng chữ Nhật (kanji + kana tự nhiên).

Ví dụ: "留学生なの？" -> 2 cụm: "留学生" (danh từ, "Du học sinh") và "なの" (MỘT cụm ngữ pháp: な là dạng nối của だ,
の tạo cấu trúc giải thích / hỏi nhấn mạnh, thân mật; ghi chú kiểu "Dùng sau danh từ để giải thích hoặc hỏi lại, vd 留学生なの？ = Là du học sinh à?").

Trả về MỘT object JSON có 2 khóa:
- "translation": nghĩa tiếng Việt tự nhiên, ngắn gọn của CẢ CÂU, vd "Xin nói chậm thôi ạ!".
- "words": mảng các cụm theo đúng thứ tự trong câu, mỗi cụm là một object gồm:
- "surface": cụm đúng như nó xuất hiện trong câu (vd "話して").
- "reading": cách đọc của surface bằng hiragana (vd "はなして").
- "dictionary_form": dạng từ điển (vd "話す"); với cụm ngữ pháp thì ghi chính cụm đó (vd "なの").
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
  Nếu không chia, nói ngắn vai trò của cụm trong câu.
- "example": 1 câu ví dụ ngắn (trình độ N5-N4) bằng tiếng Nhật, dùng đúng DẠNG TỪ ĐIỂN của từ (vd "友達と話す。"). Viết bằng KANJI như người Nhật vẫn viết (từ có kanji thì dùng kanji, KHÔNG viết toàn hiragana) để người học làm quen mặt chữ.
- "example_kana": đúng câu "example" đó nhưng viết TOÀN BỘ bằng hiragana (katakana giữ katakana), có dấu câu, để người học đọc theo (vd "ともだちとはなす。").
- "example_romaji": câu "example" viết bằng romaji Hepburn, tách từ bằng dấu cách, trợ từ đọc đúng như phát âm (は=wa, を=o, へ=e), vd "mizu o kudasai".
- "example_vi": nghĩa tiếng Việt của câu ví dụ đó.

Chỉ trả về object JSON thuần, không markdown, không giải thích.`;

export interface LlmModel {
  id: string;
  label: string;
}

// shortcut: the built-in ids are a guess at Google's naming; set LLM_MODELS ("id=Label,id=Label") to the exact ids from AI Studio.
const BUILTIN_MODELS = 'gemini-3.5-flash-lite=Gemini 3.5 Flash Lite,gemini-3.1-flash-lite=Gemini 3.1 Flash Lite';

/** Models a user may pick; the first is the default. */
export function llmModels(): LlmModel[] {
  return (process.env.LLM_MODELS || BUILTIN_MODELS)
    .split(',')
    .map((s) => {
      const [id, ...label] = s.split('=');
      return { id: id.trim(), label: label.join('=').trim() || id.trim() };
    })
    .filter((m) => m.id);
}

@Injectable()
export class LlmService {
  private client?: GoogleGenAI;

  private getClient() {
    if (!process.env.GEMINI_API_KEY) {
      throw new ServiceUnavailableException('Chưa cấu hình GEMINI_API_KEY ở backend.');
    }
    return (this.client ??= new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY }));
  }

  /** Sends the user's original sentence as-is; the LLM does the splitting, grammar and meaning. */
  async analyze(sentence: string, model?: string): Promise<ParseResult> {
    const models = llmModels();
    const id = model ?? models[0].id;
    if (!models.some((m) => m.id === id)) throw new BadRequestException('Model không hợp lệ.');
    let text: string;
    try {
      const res = await this.getClient().models.generateContent({
        model: id,
        contents: sentence,
        config: { systemInstruction: SYSTEM_PROMPT, responseMimeType: 'application/json' },
      });
      text = res.text ?? '';
    } catch (e) {
      if (e instanceof ServiceUnavailableException) throw e;
      throw new BadGatewayException(`Lỗi khi gọi LLM: ${(e as Error).message}`);
    }
    return this.toResult(this.parse(text));
  }

  private parse(text: string): { translation?: unknown; words: any[] } {
    const m = text.match(/\{[\s\S]*\}/); // tolerate stray prose / code fences
    try {
      const obj = JSON.parse(m?.[0] ?? '');
      if (Array.isArray(obj?.words)) return obj;
    } catch {}
    throw new BadGatewayException('LLM trả về dữ liệu không phải JSON hợp lệ.');
  }

  private toResult({ translation, words }: { translation?: unknown; words: any[] }): ParseResult {
    const items = words
      .filter((l) => l && typeof l.surface === 'string' && l.surface.trim())
      .map((l) => {
        const surface = String(l.surface).trim();
        const dictionary_form = String(l.dictionary_form || surface);
        const kana = String(l.kana || l.reading || surface);
        const color: PosColor = POS_COLORS.includes(l.part_of_speech_color) ? l.part_of_speech_color : 'gray';
        return {
          surface,
          dictionary_form,
          kanji: l.kanji ? String(l.kanji) : null,
          kana,
          romaji: toRomaji(kana),
          surface_romaji: toRomaji(toHiragana(String(l.reading || surface))),
          meaning_vi: String(l.meaning_vi ?? ''),
          part_of_speech: String(l.part_of_speech ?? ''),
          part_of_speech_color: color,
          grammar_note: String(l.grammar_note ?? ''),
          example: String(l.example ?? ''),
          example_kana: String(l.example_kana ?? ''),
          example_romaji: String(l.example_romaji ?? ''),
          example_vi: String(l.example_vi ?? ''),
        };
      });
    if (!items.length) throw new BadGatewayException('LLM không trả về từ nào.');
    return { translation: String(translation ?? ''), items };
  }
}
