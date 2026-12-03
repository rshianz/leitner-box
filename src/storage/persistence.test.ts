import { describe, expect, it } from 'vitest';
import type { AppData, Deck, Flashcard, StudySession } from '../domain/models';
import { DEFAULT_INTERVALS } from '../domain/models';
import { BACKUP_KEY, STORAGE_KEY, loadData, saveData } from './persistence';
import type { KeyValueStorage } from './persistence';

class MemoryStorage implements KeyValueStorage {
  private values = new Map<string, string>();

  getItem(key: string): string | null {
    return this.values.get(key) ?? null;
  }

  setItem(key: string, value: string): void {
    this.values.set(key, value);
  }

  remove(key: string): void {
    this.values.delete(key);
  }
}

const NOW = 1_700_000_000_000;

function makeDeck(overrides: Partial<Deck> = {}): Deck {
  return {
    id: 'deck-1',
    name: 'Biology',
    createdAt: NOW,
    updatedAt: NOW,
    ...overrides,
  };
}

function makeCard(overrides: Partial<Flashcard> = {}): Flashcard {
  return {
    id: 'card-1',
    deckId: 'deck-1',
    question: 'What is a cell?',
    answer: 'The basic unit of life.',
    box: 1,
    nextReviewAt: NOW,
    createdAt: NOW,
    updatedAt: NOW,
    cloze: null,
    ...overrides,
  };
}

function makeSession(overrides: Partial<StudySession> = {}): StudySession {
  return {
    id: 'session-1',
    deckId: 'deck-1',
    mode: 'normal',
    status: 'active',
    cardIds: ['card-1', 'card-2'],
    currentIndex: 0,
    answers: [],
    startedAt: NOW,
    endedAt: null,
    ...overrides,
  };
}

function makeData(): AppData {
  return {
    decks: [makeDeck()],
    cards: [
      makeCard(),
      makeCard({ id: 'card-2', question: 'What is DNA?', answer: 'Genetic material.' }),
    ],
    settings: { intervalUnit: 'days', intervals: { ...DEFAULT_INTERVALS } },
    session: null,
    lastSession: null,
  };
}

function storeRaw(storage: MemoryStorage, raw: string): void {
  storage.setItem(STORAGE_KEY, raw);
}

describe('LocalStorage persistence', () => {
  it('starts with empty data when nothing is stored', () => {
    const storage = new MemoryStorage();
    const result = loadData(storage);
    expect(result.data.decks).toEqual([]);
    expect(result.data.cards).toEqual([]);
    expect(result.warnings).toEqual([]);
  });

  it('saves and restores decks, cards and settings', () => {
    const storage = new MemoryStorage();
    const data = makeData();
    expect(saveData(storage, data)).toEqual({ ok: true });
    const loaded = loadData(storage);
    expect(loaded.warnings).toEqual([]);
    expect(loaded.data.decks).toEqual(data.decks);
    expect(loaded.data.cards).toEqual(data.cards);
    expect(loaded.data.settings).toEqual(data.settings);
  });

  it('survives invalid JSON and keeps a backup', () => {
    const storage = new MemoryStorage();
    storeRaw(storage, '{not valid json');
    const result = loadData(storage);
    expect(result.data.decks).toEqual([]);
    expect(result.warnings.length).toBeGreaterThan(0);
    expect(storage.getItem(BACKUP_KEY)).toBe('{not valid json');
  });

  it('recovers a card with an invalid box number', () => {
    const storage = new MemoryStorage();
    const payload = {
      version: 1,
      decks: [makeDeck()],
      cards: [{ ...makeCard(), box: 9 }],
      settings: { intervalUnit: 'days', intervals: { ...DEFAULT_INTERVALS } },
      session: null,
      lastSession: null,
    };
    storeRaw(storage, JSON.stringify(payload));
    const result = loadData(storage);
    expect(result.data.cards).toHaveLength(1);
    expect(result.data.cards[0]?.box).toBe(1);
    expect(result.warnings.join(' ')).toContain('box');
  });

  it('drops a card that references a missing deck', () => {
    const storage = new MemoryStorage();
    storeRaw(
      storage,
      JSON.stringify({
        version: 1,
        decks: [makeDeck()],
        cards: [makeCard({ deckId: 'missing' })],
        settings: { intervalUnit: 'days', intervals: { ...DEFAULT_INTERVALS } },
        session: null,
        lastSession: null,
      }),
    );
    const result = loadData(storage);
    expect(result.data.cards).toEqual([]);
    expect(result.warnings.length).toBeGreaterThan(0);
  });

  it('drops an incomplete deck instead of crashing', () => {
    const storage = new MemoryStorage();
    storeRaw(
      storage,
      JSON.stringify({
        version: 1,
        decks: [{ id: 'deck-1' }],
        cards: [],
        settings: { intervalUnit: 'days', intervals: { ...DEFAULT_INTERVALS } },
        session: null,
        lastSession: null,
      }),
    );
    const result = loadData(storage);
    expect(result.data.decks).toEqual([]);
    expect(result.warnings.length).toBeGreaterThan(0);
  });

  it('falls back to default settings when they are invalid', () => {
    const storage = new MemoryStorage();
    storeRaw(
      storage,
      JSON.stringify({
        version: 1,
        decks: [],
        cards: [],
        settings: { intervalUnit: 'weeks', intervals: {} },
        session: null,
        lastSession: null,
      }),
    );
    const result = loadData(storage);
    expect(result.data.settings.intervalUnit).toBe('days');
    expect(result.data.settings.intervals).toEqual(DEFAULT_INTERVALS);
  });

  it('restores an unfinished session with its answers and position', () => {
    const storage = new MemoryStorage();
    const data = makeData();
    data.session = makeSession({
      currentIndex: 1,
      answers: [
        {
          cardId: 'card-1',
          knewIt: true,
          timedOut: false,
          answeredAt: NOW,
          boxBefore: 1,
          boxAfter: 2,
          nextReviewBefore: NOW,
          nextReviewAfter: NOW + 2 * 86_400_000,
        },
      ],
    });
    const firstCard = data.cards[0];
    if (!firstCard) {
      throw new Error('Test data must contain a first card');
    }
    data.cards[0] = {
      ...firstCard,
      box: 2,
      nextReviewAt: NOW + 2 * 86_400_000,
    };

    saveData(storage, data);
    const loaded = loadData(storage);
    expect(loaded.data.session?.currentIndex).toBe(1);
    expect(loaded.data.session?.answers).toHaveLength(1);
    expect(loaded.data.session?.answers[0]?.cardId).toBe('card-1');
    expect(loaded.data.cards[0]?.box).toBe(2);
  });

  it('drops session cards that no longer exist', () => {
    const storage = new MemoryStorage();
    const data = makeData();
    data.session = makeSession({ cardIds: ['card-1', 'ghost'] });
    saveData(storage, data);
    const loaded = loadData(storage);
    expect(loaded.data.session?.cardIds).toEqual(['card-1']);
  });

  it('reports a storage write failure instead of throwing', () => {
    const failing: KeyValueStorage = {
      getItem: () => null,
      setItem: () => {
        throw new Error('quota');
      },
    };
    const result = saveData(failing, makeData());
    expect(result.ok).toBe(false);
  });
});
