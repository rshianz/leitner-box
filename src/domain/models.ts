/**
 * Central application data model.
 *
 * Every persisted structure is described here with explicit TypeScript types.
 * Data coming from LocalStorage or an imported file is `unknown` and must be
 * validated at runtime before it is turned into these types.
 */

export type BoxNumber = 1 | 2 | 3 | 4 | 5;

export const BOX_NUMBERS: readonly BoxNumber[] = [1, 2, 3, 4, 5];

export type IntervalUnit = 'days' | 'minutes';

export type ReviewIntervals = Record<BoxNumber, number>;

export interface Deck {
  id: string;
  name: string;
  createdAt: number;
  updatedAt: number;
}

/**
 * A cloze card remembers the source text it was generated from. `key` identifies
 * one blank inside that text and is used to preserve the card when the source
 * text is edited.
 */
export interface ClozeOrigin {
  groupId: string;
  key: string;
  text: string;
}

export interface Flashcard {
  id: string;
  deckId: string;
  question: string;
  answer: string;
  box: BoxNumber;
  nextReviewAt: number;
  createdAt: number;
  updatedAt: number;
  cloze: ClozeOrigin | null;
}

export type SessionMode = 'normal' | 'timed';

export type SessionStatus = 'active' | 'completed' | 'ended-early';

export interface SessionAnswer {
  cardId: string;
  knewIt: boolean;
  timedOut: boolean;
  answeredAt: number;
  boxBefore: BoxNumber;
  boxAfter: BoxNumber;
  nextReviewBefore: number;
  nextReviewAfter: number;
}

/**
 * One study session. Counts and progress are derived from `answers` and
 * `currentIndex` so that the stored data can never contradict itself.
 */
export interface StudySession {
  id: string;
  deckId: string;
  mode: SessionMode;
  status: SessionStatus;
  cardIds: string[];
  currentIndex: number;
  answers: SessionAnswer[];
  startedAt: number;
  endedAt: number | null;
}

export interface Settings {
  intervalUnit: IntervalUnit;
  intervals: ReviewIntervals;
}

export interface AppData {
  decks: Deck[];
  cards: Flashcard[];
  settings: Settings;
  session: StudySession | null;
  lastSession: StudySession | null;
}

/** Picks exactly the persisted fields, dropping UI-only state such as notices. */
export function toAppData(source: AppData): AppData {
  return {
    decks: source.decks,
    cards: source.cards,
    settings: source.settings,
    session: source.session,
    lastSession: source.lastSession,
  };
}

export interface SessionSummary {
  totalCards: number;
  answered: number;
  remaining: number;
  correct: number;
  incorrect: number;
  successPercent: number;
  durationMs: number;
  boxesChanged: number;
  timedOut: number;
}

export const DEFAULT_INTERVALS: ReviewIntervals = {
  1: 1,
  2: 2,
  3: 4,
  4: 8,
  5: 16,
};

export const DEFAULT_SETTINGS: Settings = {
  intervalUnit: 'days',
  intervals: { ...DEFAULT_INTERVALS },
};

/** Timed mode gives each card a fixed 15 second window. */
export const TIMED_CARD_SECONDS = 15;

export const TIMED_CARD_MS = TIMED_CARD_SECONDS * 1000;

/** Number of trailing seconds that count as a visible warning. */
export const TIMER_WARNING_SECONDS = 5;
