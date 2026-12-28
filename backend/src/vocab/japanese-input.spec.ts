import { BadRequestException } from '@nestjs/common';
import { normalizeJapanese } from './japanese-input';

describe('normalizeJapanese', () => {
  it.each([
    ['Yukkuri hanashite kudasai', 'ゆっくりはなしてください'],
    ['ゆっくり はなして ください', 'ゆっくりはなしてください'],
    ['留学生なの？', '留学生なの'],
  ])('%s -> %s', (input, out) => expect(normalizeJapanese(input)).toBe(out));

  it('rejects empty and non-Japanese input', () => {
    for (const s of ['   ', 'hello world xq', '123', '。！']) {
      expect(() => normalizeJapanese(s)).toThrow(BadRequestException);
    }
  });
});
