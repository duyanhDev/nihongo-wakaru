import { sm2 } from './sm2';

describe('sm2', () => {
  const fresh = { easeFactor: 2.5, intervalDays: 0, reviewCount: 0 };
  it('1 day, then 6, then interval * ease', () => {
    const a = sm2(fresh, true);
    const b = sm2(a, true);
    const c = sm2(b, true);
    expect([a.intervalDays, b.intervalDays, c.intervalDays]).toEqual([1, 6, 15]);
  });
  it('a miss resets the count, lowers the ease (never below 1.3) and stays due now', () => {
    const r = sm2({ easeFactor: 1.4, intervalDays: 15, reviewCount: 3 }, false);
    expect(r).toMatchObject({ intervalDays: 0, reviewCount: 0, easeFactor: 1.3, status: 'learning' });
  });
});
