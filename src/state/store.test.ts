import { describe, expect, it } from 'vitest';
import type { AppData, Deck, Flashcard, StudySession } from '../domain/models';
import { DEFAULT_INTERVALS } from '../domain/models';
import { exportData, importData } from '../storage/transfer';
import { reducer } from './store';
import type { AppState } from './store';

const NOW = 1_700_000_000_000;

function makeDeck(): Deck {
  return { id: 'deck-1', name: 'Biology', createdAt: NOW, updatedAt: NOW };
}

function makeCard(id: string): Flashcard {
  return {
    id,
    deckId: 'deck-1',
    question: `Question ${id}`,
    answer: `Answer ${id}`,
    box: 1,
    nextReviewAt: NOW,
    createdAt: NOW,
    updatedAt: NOW,
    cloze: null,
  };
}

function makeSession(cardIds: string[]): StudySession {
  return {
    id: 'session-1',
    deckId: 'deck-1',
    mode: 'normal',
    status: 'completed',
    cardIds,
    currentIndex: cardIds.length,
    answers: cardIds.map((cardId, index) => ({
      cardId,
      knewIt: true,
      timedOut: false,
      answeredAt: NOW + index,
      boxBefore: 1,
      boxAfter: 2,
      nextReviewBefore: NOW,
      nextReviewAfter: NOW + 2 * 86_400_000,
    })),
    startedAt: NOW,
    endedAt: NOW + 1000,
  };
}

function makeState(): AppState {
  return {
    decks: [makeDeck()],
    cards: [makeCard('a'), makeCard('b')],
    settings: { intervalUnit: 'days', intervals: { ...DEFAULT_INTERVALS } },
    session: null,
    lastSession: makeSession(['a', 'b']),
    notices: [],
  };
}

function toAppData(state: AppState): AppData {
  return {
    decks: state.decks,
    cards: state.cards,
    settings: state.settings,
    session: state.session,
    lastSession: state.lastSession,
  };
}

describe('deleting a flashcard', () => {
  it('removes its answers from the last session summary', () => {
    const state = makeState();
    const next = reducer(state, { type: 'delete-card', cardId: 'a', now: NOW + 2000 });

    expect(next.cards.map((card) => card.id)).toEqual(['b']);
    expect(next.lastSession?.cardIds).toEqual(['b']);
    expect(next.lastSession?.answers.map((answer) => answer.cardId)).toEqual(['b']);
  });

  it('keeps the exported file importable after a card is deleted', () => {
    const state = reducer(makeState(), {
      type: 'delete-card',
      cardId: 'a',
      now: NOW + 2000,
    });
    const exported = exportData(toAppData(state), NOW + 3000);
    const imported = importData(exported);

    expect(imported.ok).toBe(true);
  });

  it('clears the summary when its last card is deleted', () => {
    const state = makeState();
    const onlyCard: AppState = {
      ...state,
      cards: [makeCard('a')],
      lastSession: makeSession(['a']),
    };
    const next = reducer(onlyCard, { type: 'delete-card', cardId: 'a', now: NOW + 2000 });
    expect(next.lastSession).toBeNull();
  });
});

describe('deleting the current card of an active session', () => {
  it('continues at the next card and still exports a valid file', () => {
    const answered: StudySession = {
      id: 'session-1',
      deckId: 'deck-1',
      mode: 'normal',
      status: 'active',
      cardIds: ['a', 'b', 'c'],
      currentIndex: 1,
      answers: [
        {
          cardId: 'a',
          knewIt: true,
          timedOut: false,
          answeredAt: NOW,
          boxBefore: 1,
          boxAfter: 2,
          nextReviewBefore: NOW,
          nextReviewAfter: NOW + 2 * 86_400_000,
        },
      ],
      startedAt: NOW,
      endedAt: null,
    };
    const state: AppState = {
      ...makeState(),
      cards: [makeCard('a'), makeCard('b'), makeCard('c')],
      session: answered,
      lastSession: null,
    };

    const next = reducer(state, { type: 'delete-card', cardId: 'b', now: NOW + 2000 });
    expect(next.session?.cardIds).toEqual(['a', 'c']);
    expect(next.session?.currentIndex).toBe(1);
    expect(next.session?.cardIds[next.session.currentIndex]).toBe('c');
    expect(next.session?.status).toBe('active');

    const imported = importData(exportData(toAppData(next), NOW + 3000));
    expect(imported.ok).toBe(true);
  });
});

describe('deck deletion', () => {
  it('removes the deck cards and its sessions', () => {
    const state = makeState();
    const next = reducer(state, { type: 'delete-deck', deckId: 'deck-1', now: NOW + 2000 });
    expect(next.decks).toEqual([]);
    expect(next.cards).toEqual([]);
    expect(next.lastSession).toBeNull();
    expect(next.session).toBeNull();
  });
});
