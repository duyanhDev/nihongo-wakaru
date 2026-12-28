import { BadRequestException } from "@nestjs/common";
import { toKana } from "wanakana";

const JP_CHAR = /[\u3040-\u30ff\u3400-\u9fff]/;

/**
 * Validation + catalog key only: the LLM receives the user's original text, not this.
 * Romaji -> kana, drop whitespace and punctuation, reject anything that is not Japanese.
 */
export function normalizeJapanese(input: string): string {
  const text = toKana((input ?? "").trim().toLowerCase()).replace(
    /[\s\p{P}\p{S}]+/gu,
    "",
  );
  if (!text) throw new BadRequestException("Câu nhập vào đang trống.");
  // Leftover latin letters = romaji that could not be converted; no kana/kanji = not Japanese.
  if (!JP_CHAR.test(text) || /[a-z]/i.test(text)) {
    throw new BadRequestException("Câu nhập vào không phải tiếng Nhật hợp lệ.");
  }
  return text;
}
