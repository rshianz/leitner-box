import type { BoxNumber, Flashcard, ReviewIntervals, Settings } from './models';

const NEXT_BOX: Record<BoxNumber, BoxNumber> = {
  1: 2,
  2: 3,
  3: 4,
  4: 5,
  5: 5,
};

export const DAY_MS = 24 * 60 * 60 * 1000;
export const MINUTE_MS = 60 * 1000;

/**
 * The only place where the Leitner transition table lives. A correct answer
 * advances one box (Box 5 stays in Box 5); an incorrect answer returns to Box 1.
 */
export function nextBox(box: BoxNumber, knewIt: boolean): BoxNumber {
  return knewIt ? NEXT_BOX[box] : 1;
}

/** Length of the review interval for a box, in milliseconds. */
export function intervalMs(settings: Settings, box: BoxNumber): number {
  const unitMs = settings.intervalUnit === 'days' ? DAY_MS : MINUTE_MS;
  return settings.intervals[box] * unitMs;
}

/** The next review timestamp is always calculated from the destination box. */
export function nextReviewAt(box: BoxNumber, settings: Settings, now: number): number {
  return now + intervalMs(settings, box);
}

export function isDue(card: Flashcard, now: number): boolean {
  return card.nextReviewAt <= now;
}

export function dueCards(cards: readonly Flashcard[], now: number): Flashcard[] {
  return cards.filter((card) => isDue(card, now));
}

/** Oldest review timestamp first, with creation time as a stable tie-breaker. */
export function sortByOldestDue(cards: readonly Flashcard[]): Flashcard[] {
  return [...cards].sort(
    (left, right) => left.nextReviewAt - right.nextReviewAt || left.createdAt - right.createdAt,
  );
}

export function nextDueAt(cards: readonly Flashcard[]): number | null {
  if (cards.length === 0) {
    return null;
  }
  let earliest = cards[0]?.nextReviewAt;
  if (earliest === undefined) {
    return null;
  }
  for (const card of cards) {
    if (card.nextReviewAt < earliest) {
      earliest = card.nextReviewAt;
    }
  }
  return earliest;
}

export function boxCounts(cards: readonly Flashcard[]): ReviewIntervals {
  const counts: ReviewIntervals = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  for (const card of cards) {
    counts[card.box] += 1;
  }
  return counts;
}

/**
 * Applies one answer to a card. The card is never mutated; a new object is
 * returned with the new box, review timestamp and modification time.
 */
export function applyAnswer(
  card: Flashcard,
  knewIt: boolean,
  now: number,
  settings: Settings,
): Flashcard {
  const box = nextBox(card.box, knewIt);
  return {
    ...card,
    box,
    nextReviewAt: nextReviewAt(box, settings, now),
    updatedAt: now,
  };
}
