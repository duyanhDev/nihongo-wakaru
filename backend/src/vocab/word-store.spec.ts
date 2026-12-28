import { fillExample } from './word-store';
import { VocabItem } from './types';

const item = (o: Partial<VocabItem>): VocabItem => ({
  surface: '話して', dictionary_form: '話す', kanji: '話す', kana: 'はなす', romaji: 'hanasu', surface_romaji: 'hanashite', meaning_vi: 'Nói',
  part_of_speech: 'Động từ', part_of_speech_color: 'blue', grammar_note: '', example: '', example_vi: '', ...o,
});

describe('fillExample', () => {
  const stored = item({ example: '日本語を話す。', example_vi: 'Nói tiếng Nhật.' });
  const fresh = item({ example: '友達と話す。', example_kana: 'ともだちとはなす。', example_romaji: 'tomodachi to hanasu', example_vi: 'Nói chuyện với bạn.', meaning_vi: 'Khác' });

  it('gives an old word the whole example from the fresh analysis, and nothing else', () => {
    expect(fillExample(stored, fresh)).toEqual({ ...stored, example: '友達と話す。', example_kana: 'ともだちとはなす。', example_romaji: 'tomodachi to hanasu', example_vi: 'Nói chuyện với bạn.' });
  });

  it('leaves a word that already has its reading, or a fresh item without one', () => {
    const done = item({ example: 'a', example_kana: 'b' });
    expect(fillExample(done, fresh)).toBe(done);
    expect(fillExample(stored, item({}))).toBe(stored);
  });
});
