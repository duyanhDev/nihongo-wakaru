export interface Sm2State {
  easeFactor: number;
  intervalDays: number;
  reviewCount: number;
}

/** SM-2 with two answers: "nhớ" = quality 4, "chưa nhớ" = quality 2. A miss restarts the word and keeps it due now. */
export function sm2(s: Sm2State, remember: boolean) {
  if (!remember) {
    return { easeFactor: Math.max(1.3, s.easeFactor - 0.32), intervalDays: 0, reviewCount: 0, status: 'learning' };
  }
  const reviewCount = s.reviewCount + 1;
  const intervalDays = reviewCount === 1 ? 1 : reviewCount === 2 ? 6 : Math.round(s.intervalDays * s.easeFactor);
  // q=4: ef + 0.1 - 1 * (0.08 + 0.02) = ef, so a plain "nhớ" never changes the ease; only a miss lowers it.
  return { easeFactor: s.easeFactor, intervalDays, reviewCount, status: intervalDays >= 21 ? 'mastered' : 'review' };
}
