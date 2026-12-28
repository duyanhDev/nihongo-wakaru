import { cleanCast } from './cast';

describe('cleanCast', () => {
  it('trims names, defaults the emoji and keeps valid assignments', () => {
    expect(cleanCast({ speakers: [{ name: '  Haru ', emoji: '' }, { name: 'Lan', emoji: '👩' }], by: { 5: 1 } })).toEqual({
      speakers: [{ name: 'Haru', emoji: '🙂' }, { name: 'Lan', emoji: '👩' }],
      by: { '5': 1 },
    });
  });

  it.each([
    ['no speakers', { speakers: [] }],
    ['too many speakers', { speakers: Array(5).fill({ name: 'a', emoji: '' }) }],
    ['empty name', { speakers: [{ name: ' ', emoji: '' }] }],
    ['a speaker index out of range', { speakers: [{ name: 'a', emoji: '' }], by: { 1: 1 } }],
    ['a non-numeric sentence id', { speakers: [{ name: 'a', emoji: '' }], by: { x: 0 } }],
    ['nothing', null],
  ])('rejects %s', (_, raw) => {
    expect(() => cleanCast(raw)).toThrow();
  });
});
