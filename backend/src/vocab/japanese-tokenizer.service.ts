import { BadRequestException, Injectable } from '@nestjs/common';
import * as kuromoji from 'kuromoji';
import * as path from 'path';
import { toHiragana, toKana } from 'wanakana';
import { JpToken, PosColor } from './types';

const JP_CHAR = /[\u3040-\u30ff\u3400-\u9fff]/;
const COLOR_BY_POS: Record<string, PosColor> = {
  副詞: 'teal',
  動詞: 'blue',
  助動詞: 'purple',
  名詞: 'coral',
  代名詞: 'coral',
  形容詞: 'amber',
  助詞: 'gray',
};

/** Wraps Kuromoji. No LLM here, so it can be tested on its own. */
@Injectable()
export class JapaneseTokenizerService {
  private tokenizer?: Promise<kuromoji.Tokenizer<kuromoji.IpadicFeatures>>;

  private getTokenizer() {
    this.tokenizer ??= new Promise((resolve, reject) => {
      const dicPath = path.join(path.dirname(require.resolve('kuromoji/package.json')), 'dict');
      kuromoji.builder({ dicPath }).build((err, t) => (err ? reject(err) : resolve(t)));
    });
    return this.tokenizer;
  }

  /** Romaji -> kana, drop whitespace, reject anything that is not Japanese. */
  normalize(input: string): string {
    const text = toKana((input ?? '').trim().toLowerCase()).replace(/\s+/g, '');
    if (!text) throw new BadRequestException('Câu nhập vào đang trống.');
    // Leftover latin letters = romaji that could not be converted; no kana/kanji = not Japanese.
    if (!JP_CHAR.test(text) || /[a-z]/i.test(text)) {
      throw new BadRequestException('Câu nhập vào không phải tiếng Nhật hợp lệ.');
    }
    return text;
  }

  async tokenize(input: string): Promise<JpToken[]> {
    const text = this.normalize(input);
    const raw = (await this.getTokenizer()).tokenize(text);
    const out: JpToken[] = [];
    let head: kuromoji.IpadicFeatures | null = null; // verb/adjective that can absorb its endings

    for (const t of raw) {
      // punctuation (。、！ ...) and a lone ー (from a "-" separator like "Haru-san") are not words
      if (t.pos === '記号' || /^ー+$/.test(t.surface_form)) continue;
      const prev = out[out.length - 1];
      const isEnding =
        t.pos === '助動詞' ||
        (t.pos === '助詞' && t.pos_detail_1 === '接続助詞' && ['て', 'で'].includes(t.surface_form));
      const reading = toHiragana(t.reading ?? t.surface_form);

      if (head && prev && isEnding) {
        // hanashi + te -> hanashite (one word, inflected form of hanasu)
        prev.surface += t.surface_form;
        prev.reading += reading;
        continue;
      }
      const pos = t.pos_detail_1 === '形容動詞語幹' ? '形容詞' : t.pos;
      out.push({
        surface: t.surface_form,
        reading,
        dictionaryForm: t.basic_form && t.basic_form !== '*' ? t.basic_form : t.surface_form,
        pos,
        fallbackColor: COLOR_BY_POS[pos] ?? 'gray',
      });
      head = t.pos === '動詞' || t.pos === '形容詞' ? t : null;
    }
    return out;
  }
}
