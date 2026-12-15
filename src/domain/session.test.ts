import { describe, expect, it } from 'vitest';
import type { Flashcard, Settings } from './models';
import { DEFAULT_INTERVALS } from './models';
import {
  createSession,
  currentCardId,
  endSessionEarly,
  recordAnswer,
  removeCardsFromSession,
  sessionSummary,
} from './session';

const NOW = 1_700_000_000_000;
const DAY = 86_400_000;

const settings: Settings = { intervalUnit: 'days', intervals: { ...DEFAULT_INTERVALS } };

function makeCard(id: string, overrides: Partial<Flashcard> = {}): Flashcard {
  return {
    id,
    deckId: 'deck-1',
    question: `Question ${id}`,
    answer: `Answer ${id}`,
    box: 1,
    nextReviewAt: NOW - 1000,
    createdAt: NOW - 5000,
    updatedAt: NOW - 5000,
    cloze: null,
    ...overrides,
  };
}

describe('session creation', () => {
  it('does not start when no card is due', () => {
    const cards = [makeCard('future', { nextReviewAt: NOW + 10_000 })];
    const session = createSession({ id: 's1', deckId: 'deck-1', cards, mode: 'normal', now: NOW });
    expect(session).toBeNull();
  });

  it('includes only due cards of the deck, oldest first', () => {
    const cards = [
      makeCard('future', { nextReviewAt: NOW + 10_000 }),
      makeCard('newer', { nextReviewAt: NOW - 1000 }),
      makeCard('oldest', { nextReviewAt: NOW - 9000 }),
      makeCard('other-deck', { deckId: 'deck-2', nextReviewAt: NOW - 50000 }),
    ];
    const session = createSession({ id: 's1', deckId: 'deck-1', cards, mode: 'normal', now: NOW });
    expect(session?.cardIds).toEqual(['oldest', 'newer']);
    expect(session?.mode).toBe('normal');
    expect(session?.status).toBe('active');
  });
});

describe('recording answers', () => {
  function activeSession() {
    const cards = [makeCard('a'), makeCard('b')];
    const session = createSession({
      id: 's1',
      deckId: 'deck-1',
      cards,
      mode: 'normal',
      now: NOW,
    });
    if (!session) {
      throw new Error('Session was not created');
    }
    return { session, cards };
  }

  it('updates the card schedule and advances the session', () => {
    const { session, cards } = activeSession();
    const first = cards[0];
    expect(first).toBeTruthy();
    if (!first) {
      return;
    }
    const result = recordAnswer({ session, card: first, knewIt: true, now: NOW, settings });
    expect(result).not.toBeNull();
    if (!result) {
      return;
    }
    expect(result.card.box).toBe(2);
    expect(result.card.nextReviewAt).toBe(NOW + 2 * DAY);
    expect(result.session.currentIndex).toBe(1);
    expect(result.session.answers).toHaveLength(1);
    expect(currentCardId(result.session)).toBe('b');
  });

  it('blocks a duplicate answer for the same card and session snapshot', () => {
    const { session, cards } = activeSession();
    const first = cards[0];
    if (!first) {
      return;
    }
    const result = recordAnswer({ session, card: first, knewIt: true, now: NOW, settings });
    expect(result).not.toBeNull();
    if (!result) {
      return;
    }
    const duplicate = recordAnswer({
      session: result.session,
      card: first,
      knewIt: true,
      now: NOW,
      settings,
    });
    expect(duplicate).toBeNull();
    const duplicateFromOldSnapshot = recordAnswer({
      session,
      card: first,
      knewIt: false,
      now: NOW,
      settings,
    });
    expect(duplicateFromOldSnapshot).not.toBeNull();
  });

  it('records a timed out answer as incorrect', () => {
    const { session, cards } = activeSession();
    const first = cards[0];
    if (!first) {
      return;
    }
    const result = recordAnswer({
      session,
      card: first,
      knewIt: true,
      now: NOW,
      settings,
      timedOut: true,
    });
    expect(result?.card.box).toBe(1);
    expect(result?.session.answers[0]?.timedOut).toBe(true);
    expect(result?.session.answers[0]?.knewIt).toBe(false);
  });

  it('completes after the last card and produces a summary', () => {
    const { session, cards } = activeSession();
    const [a, b] = cards;
    if (!a || !b) {
      return;
    }
    const first = recordAnswer({ session, card: a, knewIt: true, now: NOW, settings });
    if (!first) {
      return;
    }
    const second = recordAnswer({
      session: first.session,
      card: b,
      knewIt: false,
      now: NOW + 30_000,
      settings,
    });
    expect(second?.session.status).toBe('completed');
    if (!second) {
      return;
    }
    const summary = sessionSummary(second.session, NOW + 60_000);
    expect(summary.answered).toBe(2);
    expect(summary.correct).toBe(1);
    expect(summary.incorrect).toBe(1);
    expect(summary.successPercent).toBe(50);
    // Box 1 -> 2 changed; the incorrect answer kept the other card in Box 1.
    expect(summary.boxesChanged).toBe(1);
    expect(summary.durationMs).toBe(30_000);
  });

  it('ends early without touching unanswered cards', () => {
    const { session, cards } = activeSession();
    const first = cards[0];
    if (!first) {
      return;
    }
    const answered = recordAnswer({ session, card: first, knewIt: true, now: NOW, settings });
    if (!answered) {
      return;
    }
    const ended = endSessionEarly(answered.session, NOW + 5000);
    expect(ended.status).toBe('ended-early');
    expect(ended.answers).toHaveLength(1);
    expect(ended.currentIndex).toBe(1);
    expect(ended.cardIds).toHaveLength(2);
  });
});

describe('removing deleted cards from a session', () => {
  function sessionWithFirstAnswered() {
    const cards = [makeCard('a'), makeCard('b'), makeCard('c')];
    const session = createSession({
      id: 's1',
      deckId: 'deck-1',
      cards,
      mode: 'normal',
      now: NOW,
    });
    const first = cards[0];
    if (!session || !first) {
      throw new Error('Session was not created');
    }
    const answered = recordAnswer({ session, card: first, knewIt: true, now: NOW, settings });
    if (!answered) {
      throw new Error('The answer was not recorded');
    }
    return answered.session;
  }

  it('moves to the next card when the current card is deleted', () => {
    const answered = sessionWithFirstAnswered();
    expect(currentCardId(answered)).toBe('b');

    const updated = removeCardsFromSession(answered, ['b'], NOW);
    expect(updated.cardIds).toEqual(['a', 'c']);
    expect(updated.answers.map((answer) => answer.cardId)).toEqual(['a']);
    expect(updated.currentIndex).toBe(1);
    expect(currentCardId(updated)).toBe('c');
    expect(updated.status).toBe('active');
  });

  it('drops an answered card and keeps the same current card', () => {
    const answered = sessionWithFirstAnswered();
    const updated = removeCardsFromSession(answered, ['a'], NOW);
    expect(updated.cardIds).toEqual(['b', 'c']);
    expect(updated.answers).toEqual([]);
    expect(updated.currentIndex).toBe(0);
    expect(currentCardId(updated)).toBe('b');
  });

  it('keeps a future card deletion from moving the current position', () => {
    const answered = sessionWithFirstAnswered();
    const updated = removeCardsFromSession(answered, ['c'], NOW);
    expect(updated.cardIds).toEqual(['a', 'b']);
    expect(updated.currentIndex).toBe(1);
    expect(currentCardId(updated)).toBe('b');
  });

  it('completes the session when its last card is deleted', () => {
    const cards = [makeCard('a')];
    const session = createSession({
      id: 's1',
      deckId: 'deck-1',
      cards,
      mode: 'normal',
      now: NOW,
    });
    if (!session) {
      return;
    }
    const updated = removeCardsFromSession(session, ['a'], NOW);
    expect(updated.cardIds).toEqual([]);
    expect(updated.status).toBe('completed');
  });
});
