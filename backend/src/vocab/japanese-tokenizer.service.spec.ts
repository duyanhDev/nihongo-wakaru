import { BadRequestException } from '@nestjs/common';
import { JapaneseTokenizerService } from './japanese-tokenizer.service';

describe('JapaneseTokenizerService', () => {
  const svc = new JapaneseTokenizerService();

  it.each(['Yukkuri hanashite kudasai', 'ゆっくり はなして ください', 'ゆっくり話してください'])(
    'splits %s into 3 words with te-form merged',
    async (s) => {
      const t = await svc.tokenize(s);
      expect(t.map((x) => x.dictionaryForm)).toEqual(['ゆっくり', expect.stringMatching(/^(話す|はなす)$/), 'くださる']);
      expect(t[1].surface).toMatch(/^(話して|はなして)$/);
      expect(t[1].reading).toBe('はなして');
      expect(t[0].fallbackColor).toBe('teal');
      expect(t[1].fallbackColor).toBe('blue');
    },
  );

  it('rejects empty and non-Japanese input', async () => {
    await expect(svc.tokenize('   ')).rejects.toBeInstanceOf(BadRequestException);
    await expect(svc.tokenize('hello world xq')).rejects.toBeInstanceOf(BadRequestException);
    await expect(svc.tokenize('123')).rejects.toBeInstanceOf(BadRequestException);
  });
});
