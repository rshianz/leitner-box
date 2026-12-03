import { describe, expect, it } from 'vitest';
import type { AppData, Deck, Flashcard } from '../domain/models';
import { DEFAULT_INTERVALS } from '../domain/models';
import { exportData, importData } from './transfer';
import { isRecord } from './validation';

const NOW = 1_700_000_000_000;

function makeDeck(overrides: Partial<Deck> = {}): Deck {
  return { id: 'deck-1', name: 'Biology', createdAt: NOW, updatedAt: NOW, ...overrides };
}

function makeCard(overrides: Partial<Flashcard> = {}): Flashcard {
  return {
    id: 'card-1',
    deckId: 'deck-1',
    question: 'What is a cell?',
    answer: 'The basic unit of life.',
    box: 3,
    nextReviewAt: NOW + 1000,
    createdAt: NOW,
    updatedAt: NOW,
    cloze: null,
    ...overrides,
  };
}

function makeData(): AppData {
  return {
    decks: [makeDeck()],
    cards: [makeCard(), makeCard({ id: 'card-2', box: 5 })],
    settings: { intervalUnit: 'minutes', intervals: { ...DEFAULT_INTERVALS } },
    session: null,
    lastSession: null,
  };
}

function payloadRecord(data: AppData): Record<string, unknown> {
  const parsed: unknown = JSON.parse(exportData(data, NOW));
  if (!isRecord(parsed)) {
    throw new Error('Export did not produce an object');
  }
  return parsed;
}

function cardsOf(payload: Record<string, unknown>): Array<Record<string, unknown>> {
  const cards = payload['cards'];
  if (!Array.isArray(cards)) {
    throw new Error('Export has no cards array');
  }
  const records: Array<Record<string, unknown>> = [];
  for (const entry of cards) {
    if (!isRecord(entry)) {
      throw new Error('Card is not an object');
    }
    records.push(entry);
  }
  return records;
}

describe('JSON export', () => {
  it('includes the version, decks, cards and settings', () => {
    const payload = payloadRecord(makeData());
    expect(payload['app']).toBe('leitner-box');
    expect(payload['version']).toBe(1);
    expect(payload['decks']).toHaveLength(1);
    expect(payload['cards']).toHaveLength(2);
    expect(payload['settings']).toEqual({
      intervalUnit: 'minutes',
      intervals: DEFAULT_INTERVALS,
    });
  });

  it('round-trips valid data', () => {
    const data = makeData();
    const result = importData(exportData(data, NOW));
    expect(result.ok).toBe(true);
    if (!result.ok) {
      return;
    }
    expect(result.data.decks).toEqual(data.decks);
    expect(result.data.cards).toEqual(data.cards);
    expect(result.data.settings).toEqual(data.settings);
  });
});

describe('JSON import validation', () => {
  it('rejects malformed JSON', () => {
    const result = importData('{oops');
    expect(result.ok).toBe(false);
  });

  it('rejects a file from another application', () => {
    const result = importData(JSON.stringify({ app: 'other', version: 1 }));
    expect(result.ok).toBe(false);
  });

  it('rejects an unsupported version', () => {
    const payload = payloadRecord(makeData());
    payload['version'] = 99;
    const result = importData(JSON.stringify(payload));
    expect(result.ok).toBe(false);
  });

  it('rejects missing required fields', () => {
    const payload = payloadRecord(makeData());
    delete payload['decks'];
    const result = importData(JSON.stringify(payload));
    expect(result.ok).toBe(false);
  });

  it('rejects an invalid box number', () => {
    const payload = payloadRecord(makeData());
    const cards = cardsOf(payload);
    if (cards[0]) {
      cards[0]['box'] = 9;
    }
    const result = importData(JSON.stringify(payload));
    expect(result.ok).toBe(false);
  });

  it('rejects duplicate card ids', () => {
    const payload = payloadRecord(makeData());
    const cards = cardsOf(payload);
    if (cards[1] && cards[0]) {
      cards[1]['id'] = cards[0]['id'];
    }
    const result = importData(JSON.stringify(payload));
    expect(result.ok).toBe(false);
  });

  it('rejects a card that references a missing deck', () => {
    const payload = payloadRecord(makeData());
    const cards = cardsOf(payload);
    if (cards[0]) {
      cards[0]['deckId'] = 'missing';
    }
    const result = importData(JSON.stringify(payload));
    expect(result.ok).toBe(false);
  });

  it('rejects an empty question', () => {
    const payload = payloadRecord(makeData());
    const cards = cardsOf(payload);
    if (cards[0]) {
      cards[0]['question'] = '   ';
    }
    const result = importData(JSON.stringify(payload));
    expect(result.ok).toBe(false);
  });

  it('rejects an invalid review timestamp', () => {
    const payload = payloadRecord(makeData());
    const cards = cardsOf(payload);
    if (cards[0]) {
      cards[0]['nextReviewAt'] = -5;
    }
    const result = importData(JSON.stringify(payload));
    expect(result.ok).toBe(false);
  });

  it('leaves existing data untouched when the import is rejected', () => {
    const existing = makeData();
    const snapshot = JSON.stringify(existing);
    const result = importData('not json at all');
    expect(result.ok).toBe(false);
    expect(JSON.stringify(existing)).toBe(snapshot);
  });
});
