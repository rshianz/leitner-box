import type {
  AppData,
  BoxNumber,
  ClozeOrigin,
  Deck,
  Flashcard,
  ReviewIntervals,
  SessionAnswer,
  SessionMode,
  SessionStatus,
  Settings,
  StudySession,
} from '../domain/models';
import { DEFAULT_INTERVALS, DEFAULT_SETTINGS } from '../domain/models';

export type ParseMode = 'strict' | 'lenient';

export interface ParseResult {
  data: AppData;
  issues: string[];
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function readNonEmptyString(value: unknown): string | null {
  if (typeof value !== 'string') {
    return null;
  }
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

export function readTimestamp(value: unknown): number | null {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
    return null;
  }
  return Math.floor(value);
}

export function readPositiveNumber(value: unknown): number | null {
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) {
    return null;
  }
  return value;
}

export function readBox(value: unknown): BoxNumber | null {
  if (value === 1 || value === 2 || value === 3 || value === 4 || value === 5) {
    return value;
  }
  return null;
}

export function readMode(value: unknown): SessionMode | null {
  if (value === 'normal' || value === 'timed') {
    return value;
  }
  return null;
}

function readStatus(value: unknown): SessionStatus | null {
  if (value === 'active' || value === 'completed' || value === 'ended-early') {
    return value;
  }
  return null;
}

function readIntervalMap(value: unknown): ReviewIntervals | null {
  if (!isRecord(value)) {
    return null;
  }
  const one = readPositiveNumber(value['1']);
  const two = readPositiveNumber(value['2']);
  const three = readPositiveNumber(value['3']);
  const four = readPositiveNumber(value['4']);
  const five = readPositiveNumber(value['5']);
  if (one === null || two === null || three === null || four === null || five === null) {
    return null;
  }
  return { 1: one, 2: two, 3: three, 4: four, 5: five };
}

function parseDeck(
  value: unknown,
  path: string,
  issues: string[],
  mode: ParseMode,
): Deck | null {
  if (!isRecord(value)) {
    issues.push(`${path} is not an object.`);
    return null;
  }
  const id = readNonEmptyString(value.id);
  const name = readNonEmptyString(value.name);
  if (!id) {
    issues.push(`${path}.id is missing or empty.`);
  }
  if (!name) {
    issues.push(`${path}.name is missing or empty.`);
  }
  const createdAt = readTimestamp(value.createdAt) ?? (mode === 'lenient' ? 0 : null);
  const updatedAt = readTimestamp(value.updatedAt) ?? (mode === 'lenient' ? 0 : null);
  if (createdAt === null) {
    issues.push(`${path}.createdAt is not a valid timestamp.`);
  }
  if (updatedAt === null) {
    issues.push(`${path}.updatedAt is not a valid timestamp.`);
  }
  if (!id || !name || createdAt === null || updatedAt === null) {
    return null;
  }
  return { id, name, createdAt, updatedAt };
}

function parseCloze(
  value: unknown,
  path: string,
  issues: string[],
): ClozeOrigin | null {
  if (value === null || value === undefined) {
    return null;
  }
  if (!isRecord(value)) {
    issues.push(`${path} is not a valid cloze reference.`);
    return null;
  }
  const groupId = readNonEmptyString(value.groupId);
  const key = readNonEmptyString(value.key);
  const text = readNonEmptyString(value.text);
  if (!groupId || !key || !text) {
    issues.push(`${path} is missing cloze fields.`);
    return null;
  }
  return { groupId, key, text };
}

function parseFlashcard(
  value: unknown,
  path: string,
  issues: string[],
  mode: ParseMode,
): Flashcard | null {
  if (!isRecord(value)) {
    issues.push(`${path} is not an object.`);
    return null;
  }

  const id = readNonEmptyString(value.id);
  const deckId = readNonEmptyString(value.deckId);
  const question = readNonEmptyString(value.question);
  const answer = readNonEmptyString(value.answer);
  const rawBox = readBox(value.box);
  const rawNextReview = readTimestamp(value.nextReviewAt);

  if (!id) {
    issues.push(`${path}.id is missing or empty.`);
  }
  if (!deckId) {
    issues.push(`${path}.deckId is missing or empty.`);
  }
  if (!question) {
    issues.push(`${path}.question is missing or empty.`);
  }
  if (!answer) {
    issues.push(`${path}.answer is missing or empty.`);
  }

  let box: BoxNumber | null = rawBox;
  if (rawBox === null) {
    issues.push(`${path}.box must be a number between 1 and 5.`);
    box = mode === 'lenient' ? 1 : null;
  }

  let nextReviewAt: number | null = rawNextReview;
  if (rawNextReview === null) {
    issues.push(`${path}.nextReviewAt is not a valid timestamp.`);
    nextReviewAt = mode === 'lenient' ? 0 : null;
  }

  const createdAt = readTimestamp(value.createdAt) ?? (mode === 'lenient' ? 0 : null);
  const updatedAt = readTimestamp(value.updatedAt) ?? (mode === 'lenient' ? 0 : null);
  if (createdAt === null) {
    issues.push(`${path}.createdAt is not a valid timestamp.`);
  }
  if (updatedAt === null) {
    issues.push(`${path}.updatedAt is not a valid timestamp.`);
  }

  const clozeIssues: string[] = [];
  const cloze = parseCloze(value.cloze, `${path}.cloze`, clozeIssues);
  issues.push(...clozeIssues);

  if (!id || !deckId || !question || !answer || box === null || nextReviewAt === null) {
    return null;
  }
  if (createdAt === null || updatedAt === null) {
    return null;
  }

  return {
    id,
    deckId,
    question,
    answer,
    box,
    nextReviewAt,
    createdAt,
    updatedAt,
    cloze: clozeIssues.length > 0 ? null : cloze,
  };
}

function parseAnswer(
  value: unknown,
  path: string,
  issues: string[],
): SessionAnswer | null {
  if (!isRecord(value)) {
    issues.push(`${path} is not an object.`);
    return null;
  }
  const cardId = readNonEmptyString(value.cardId);
  const knewIt = typeof value.knewIt === 'boolean' ? value.knewIt : null;
  const timedOut = typeof value.timedOut === 'boolean' ? value.timedOut : null;
  const answeredAt = readTimestamp(value.answeredAt);
  const boxBefore = readBox(value.boxBefore);
  const boxAfter = readBox(value.boxAfter);
  const nextReviewBefore = readTimestamp(value.nextReviewBefore);
  const nextReviewAfter = readTimestamp(value.nextReviewAfter);

  if (
    !cardId ||
    knewIt === null ||
    timedOut === null ||
    answeredAt === null ||
    boxBefore === null ||
    boxAfter === null ||
    nextReviewBefore === null ||
    nextReviewAfter === null
  ) {
    issues.push(`${path} is not a valid session answer.`);
    return null;
  }
  return {
    cardId,
    knewIt,
    timedOut,
    answeredAt,
    boxBefore,
    boxAfter,
    nextReviewBefore,
    nextReviewAfter,
  };
}

function parseSession(
  value: unknown,
  path: string,
  issues: string[],
  mode: ParseMode,
  deckIds: ReadonlySet<string>,
  cardIds: ReadonlySet<string>,
): StudySession | null {
  if (!isRecord(value)) {
    issues.push(`${path} is not an object.`);
    return null;
  }

  const id = readNonEmptyString(value.id);
  const deckId = readNonEmptyString(value.deckId);
  const sessionMode = readMode(value.mode);
  const status = readStatus(value.status);
  const startedAt = readTimestamp(value.startedAt);
  const rawEnd = value.endedAt === null ? null : readTimestamp(value.endedAt);
  const rawCardIds = Array.isArray(value.cardIds) ? value.cardIds : null;
  const rawAnswers = Array.isArray(value.answers) ? value.answers : null;
  const currentIndex = typeof value.currentIndex === 'number' && Number.isInteger(value.currentIndex)
    ? value.currentIndex
    : 0;

  if (!id) {
    issues.push(`${path}.id is missing or empty.`);
  }
  if (!deckId || !deckIds.has(deckId)) {
    issues.push(`${path}.deckId does not reference an existing deck.`);
  }
  if (!sessionMode) {
    issues.push(`${path}.mode must be "normal" or "timed".`);
  }
  if (!status) {
    issues.push(`${path}.status is invalid.`);
  }
  if (startedAt === null) {
    issues.push(`${path}.startedAt is not a valid timestamp.`);
  }
  if (!rawCardIds) {
    issues.push(`${path}.cardIds must be an array.`);
  }
  if (!rawAnswers) {
    issues.push(`${path}.answers must be an array.`);
  }

  if (!id || deckId === null || !deckIds.has(deckId) || !sessionMode || !status) {
    return null;
  }
  if (startedAt === null || !rawCardIds || !rawAnswers) {
    return null;
  }

  const resolvedCards: string[] = [];
  const seenCards = new Set<string>();
  for (const entry of rawCardIds) {
    if (typeof entry !== 'string') {
      issues.push(`${path}.cardIds contains a non-string entry.`);
      continue;
    }
    if (!cardIds.has(entry)) {
      if (mode === 'strict') {
        issues.push(`${path}.cardIds references a missing flashcard.`);
      }
      continue;
    }
    if (seenCards.has(entry)) {
      issues.push(`${path}.cardIds contains a duplicate card.`);
      continue;
    }
    seenCards.add(entry);
    resolvedCards.push(entry);
  }

  const answers: SessionAnswer[] = [];
  const answeredCards = new Set<string>();
  for (const entry of rawAnswers) {
    const answer = parseAnswer(entry, `${path}.answers[]`, issues);
    if (!answer) {
      continue;
    }
    if (!seenCards.has(answer.cardId)) {
      issues.push(`${path}.answers references a card outside the session.`);
      continue;
    }
    if (answeredCards.has(answer.cardId)) {
      issues.push(`${path}.answers contains a duplicate answer.`);
      continue;
    }
    answeredCards.add(answer.cardId);
    answers.push(answer);
  }

  let resolvedStatus: SessionStatus = status;
  let endedAt: number | null = rawEnd;
  if (resolvedStatus === 'active' && answers.length >= resolvedCards.length) {
    resolvedStatus = 'completed';
  }
  if (resolvedStatus !== 'active' && endedAt === null) {
    endedAt = startedAt;
  }
  if (resolvedStatus === 'active') {
    endedAt = null;
  }

  const nextIndex = Math.min(answers.length, resolvedCards.length);
  if (currentIndex !== nextIndex && mode === 'strict') {
    issues.push(`${path}.currentIndex does not match the recorded answers.`);
  }

  if (resolvedCards.length === 0) {
    issues.push(`${path} contains no cards.`);
    return null;
  }

  return {
    id,
    deckId,
    mode: sessionMode,
    status: resolvedStatus,
    cardIds: resolvedCards,
    currentIndex: nextIndex,
    answers,
    startedAt,
    endedAt,
  };
}

function parseSettings(
  value: unknown,
  path: string,
  issues: string[],
): Settings | null {
  if (!isRecord(value)) {
    issues.push(`${path} is not an object.`);
    return null;
  }
  const unit = value.intervalUnit === 'days' || value.intervalUnit === 'minutes'
    ? value.intervalUnit
    : null;
  const intervals = readIntervalMap(value.intervals);
  if (!unit) {
    issues.push(`${path}.intervalUnit must be "days" or "minutes".`);
  }
  if (!intervals) {
    issues.push(`${path}.intervals must contain positive numbers for boxes 1 to 5.`);
  }
  if (!unit || !intervals) {
    return null;
  }
  return { intervalUnit: unit, intervals };
}

function uniqueBy<T>(items: readonly T[], keyOf: (item: T) => string): T[] {
  const seen = new Set<string>();
  const result: T[] = [];
  for (const item of items) {
    const key = keyOf(item);
    if (seen.has(key)) {
      continue;
    }
    seen.add(key);
    result.push(item);
  }
  return result;
}

export function emptyAppData(): AppData {
  return {
    decks: [],
    cards: [],
    settings: { intervalUnit: DEFAULT_SETTINGS.intervalUnit, intervals: { ...DEFAULT_INTERVALS } },
    session: null,
    lastSession: null,
  };
}

/**
 * Turns unknown data into application data. In strict mode any issue means the
 * caller must reject the whole payload; in lenient mode issues are warnings and
 * recoverable records are kept with safe defaults.
 */
export function parseAppData(value: unknown, mode: ParseMode): ParseResult {
  const issues: string[] = [];
  if (!isRecord(value)) {
    issues.push('The stored data is not an object.');
    return { data: emptyAppData(), issues };
  }

  const rawDecks = Array.isArray(value.decks) ? value.decks : null;
  const rawCards = Array.isArray(value.cards) ? value.cards : null;
  if (!rawDecks) {
    issues.push('decks must be an array.');
  }
  if (!rawCards) {
    issues.push('cards must be an array.');
  }

  const parsedDecks: Deck[] = [];
  if (rawDecks) {
    rawDecks.forEach((entry, index) => {
      const deck = parseDeck(entry, `decks[${index}]`, issues, mode);
      if (deck) {
        parsedDecks.push(deck);
      }
    });
  }
  const decks = uniqueBy(parsedDecks, (deck) => deck.id);
  if (decks.length !== parsedDecks.length) {
    issues.push('Duplicate deck ids were removed.');
  }

  const nameKeys = new Set<string>();
  const namedDecks: Deck[] = [];
  for (const deck of decks) {
    const key = deck.name.toLowerCase();
    if (nameKeys.has(key)) {
      issues.push(`Duplicate deck name "${deck.name}" was removed.`);
      continue;
    }
    nameKeys.add(key);
    namedDecks.push(deck);
  }

  const deckIds = new Set(namedDecks.map((deck) => deck.id));
  const parsedCards: Flashcard[] = [];
  if (rawCards) {
    rawCards.forEach((entry, index) => {
      const card = parseFlashcard(entry, `cards[${index}]`, issues, mode);
      if (!card) {
        return;
      }
      if (!deckIds.has(card.deckId)) {
        issues.push(`cards[${index}] references a deck that does not exist.`);
        return;
      }
      parsedCards.push(card);
    });
  }
  const cards = uniqueBy(parsedCards, (card) => card.id);
  if (cards.length !== parsedCards.length) {
    issues.push('Duplicate flashcard ids were removed.');
  }

  const settings =
    parseSettings(value.settings, 'settings', issues) ??
    (mode === 'lenient' ? { ...DEFAULT_SETTINGS, intervals: { ...DEFAULT_INTERVALS } } : null);

  const cardIds = new Set(cards.map((card) => card.id));

  let session: StudySession | null = null;
  if (value.session !== null && value.session !== undefined) {
    session = parseSession(value.session, 'session', issues, mode, deckIds, cardIds);
  }

  let lastSession: StudySession | null = null;
  if (value.lastSession !== null && value.lastSession !== undefined) {
    lastSession = parseSession(
      value.lastSession,
      'lastSession',
      issues,
      mode,
      deckIds,
      cardIds,
    );
  }

  return {
    data: {
      decks: namedDecks,
      cards,
      settings: settings ?? { intervalUnit: 'days', intervals: { ...DEFAULT_INTERVALS } },
      session,
      lastSession,
    },
    issues,
  };
}
