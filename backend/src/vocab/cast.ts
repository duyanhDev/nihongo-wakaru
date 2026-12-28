import { BadRequestException } from '@nestjs/common';

/** Who speaks in a topic's Hội thoại view. `by` maps a sentence id to an index into `speakers`; lines without an entry alternate. */
export interface Cast {
  speakers: { name: string; emoji: string }[];
  by: Record<string, number>;
}

const MAX_SPEAKERS = 4;
const MAX_LINES = 200;

/** Validates (and trims) a cast from a client or from the LLM; throws 400 when it is not one. */
export function cleanCast(raw: any): Cast {
  const bad = () => new BadRequestException('Dữ liệu nhân vật không hợp lệ.');
  if (!Array.isArray(raw?.speakers) || raw.speakers.length < 1 || raw.speakers.length > MAX_SPEAKERS) throw bad();
  const speakers = raw.speakers.map((s: any) => {
    const name = typeof s?.name === 'string' ? s.name.trim().replace(/\s+/g, ' ') : '';
    const emoji = typeof s?.emoji === 'string' ? s.emoji.trim() : '';
    if (!name || name.length > 20 || emoji.length > 8) throw bad();
    return { name, emoji: emoji || '🙂' };
  });
  const by: Record<string, number> = {};
  const entries = Object.entries(raw.by ?? {});
  if (entries.length > MAX_LINES) throw bad();
  for (const [id, i] of entries) {
    if (!/^\d+$/.test(id) || !Number.isInteger(i) || (i as number) < 0 || (i as number) >= speakers.length) throw bad();
    by[id] = i as number;
  }
  return { speakers, by };
}
