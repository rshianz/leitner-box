import { describe, expect, it } from 'vitest';
import {
  DAY_MS,
  MINUTE_MS,
  applyAnswer,
  boxCounts,
  dueCards,
  intervalMs,
  isDue,
  nextBox,
  nextReviewAt,
  sortByOldestDue,
} from './leitner';
import type { BoxNumber, Flashcard, Settings } from './models';
import { DEFAULT_INTERVALS } from './models';

const NOW = 1_700_000_000_000;

const daySettings: Settings = { intervalUnit: 'days', intervals: { ...DEFAULT_INTERVALS } };
const minuteSettings: Settings = { intervalUnit: 'minutes', intervals: { ...DEFAULT_INTERVALS } };

function makeCard(overrides: Partial<Flashcard> = {}): Flashcard {
  return {
    id: 'card-1',
    deckId: 'deck-1',
    question: 'Question',
    answer: 'Answer',
    box: 1,
    nextReviewAt: NOW,
    createdAt: NOW - 1000,
    updatedAt: NOW - 1000,
    cloze: null,
    ...overrides,
  };
}

describe('Leitner transition table', () => {
  const rows: Array<{ from: BoxNumber; knewIt: boolean; to: BoxNumber; days: number }> = [
    { from: 1, knewIt: true, to: 2, days: 2 },
    { from: 1, knewIt: false, to: 1, days: 1 },
    { from: 2, knewIt: true, to: 3, days: 4 },
    { from: 2, knewIt: false, to: 1, days: 1 },
    { from: 3, knewIt: true, to: 4, days: 8 },
    { from: 3, knewIt: false, to: 1, days: 1 },
    { from: 4, knewIt: true, to: 5, days: 16 },
    { from: 4, knewIt: false, to: 1, days: 1 },
    { from: 5, knewIt: true, to: 5, days: 16 },
    { from: 5, knewIt: false, to: 1, days: 1 },
  ];

  for (const row of rows) {
    it(`box ${row.from} + ${row.knewIt ? 'correct' : 'incorrect'} -> box ${row.to} after ${row.days} days`, () => {
      const card = makeCard({ box: row.from });
      const updated = applyAnswer(card, row.knewIt, NOW, daySettings);
      expect(updated.box).toBe(row.to);
      expect(updated.nextReviewAt - NOW).toBe(row.days * DAY_MS);
      expect(nextBox(row.from, row.knewIt)).toBe(row.to);
    });
  }

  it('keeps a Box 5 card in Box 5 after a correct answer', () => {
    const updated = applyAnswer(makeCard({ box: 5 }), true, NOW, daySettings);
    expect(updated.box).toBe(5);
    expect(updated.nextReviewAt).toBe(nextReviewAt(5, daySettings, NOW));
  });

  it('uses the destination box interval, not the previous box', () => {
    const updated = applyAnswer(makeCard({ box: 2 }), true, NOW, daySettings);
    expect(updated.box).toBe(3);
    expect(updated.nextReviewAt - NOW).toBe(4 * DAY_MS);
    expect(updated.nextReviewAt - NOW).not.toBe(2 * DAY_MS);
  });
});

describe('review scheduling', () => {
  it('uses day intervals from settings', () => {
    expect(intervalMs(daySettings, 1)).toBe(DAY_MS);
    expect(intervalMs(daySettings, 5)).toBe(16 * DAY_MS);
  });

  it('supports minute intervals for fast testing', () => {
    expect(intervalMs(minuteSettings, 1)).toBe(MINUTE_MS);
    expect(intervalMs(minuteSettings, 3)).toBe(4 * MINUTE_MS);
    const updated = applyAnswer(makeCard({ box: 1 }), true, NOW, minuteSettings);
    expect(updated.nextReviewAt - NOW).toBe(2 * MINUTE_MS);
  });

  it('treats a card as due exactly at its review timestamp', () => {
    expect(isDue(makeCard({ nextReviewAt: NOW }), NOW)).toBe(true);
    expect(isDue(makeCard({ nextReviewAt: NOW - 1 }), NOW)).toBe(true);
    expect(isDue(makeCard({ nextReviewAt: NOW + 1 }), NOW)).toBe(false);
  });

  it('filters due cards and sorts the oldest review first', () => {
    const cards = [
      makeCard({ id: 'future', nextReviewAt: NOW + 10_000 }),
      makeCard({ id: 'newer', nextReviewAt: NOW - 1000 }),
      makeCard({ id: 'oldest', nextReviewAt: NOW - 5000 }),
    ];
    expect(dueCards(cards, NOW).map((card) => card.id)).toEqual(['newer', 'oldest']);
    expect(sortByOldestDue(cards).map((card) => card.id)).toEqual([
      'oldest',
      'newer',
      'future',
    ]);
  });

  it('counts cards per box', () => {
    const counts = boxCounts([
      makeCard({ box: 1 }),
      makeCard({ box: 1 }),
      makeCard({ box: 5 }),
    ]);
    expect(counts).toEqual({ 1: 2, 2: 0, 3: 0, 4: 0, 5: 1 });
  });
});
