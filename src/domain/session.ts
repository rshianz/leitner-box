import type {
  Flashcard,
  SessionAnswer,
  SessionMode,
  SessionSummary,
  Settings,
  StudySession,
} from './models';
import { applyAnswer, isDue, sortByOldestDue } from './leitner';

export function currentCardId(session: StudySession): string | null {
  return session.cardIds[session.currentIndex] ?? null;
}

/**
 * Builds a session from the due cards of one deck, oldest review first.
 * Returns null when nothing is due, so an empty session can never start.
 */
export function createSession(params: {
  id: string;
  deckId: string;
  cards: readonly Flashcard[];
  mode: SessionMode;
  now: number;
}): StudySession | null {
  const due = sortByOldestDue(
    params.cards.filter((card) => card.deckId === params.deckId && isDue(card, params.now)),
  );
  if (due.length === 0) {
    return null;
  }
  return {
    id: params.id,
    deckId: params.deckId,
    mode: params.mode,
    status: 'active',
    cardIds: due.map((card) => card.id),
    currentIndex: 0,
    answers: [],
    startedAt: params.now,
    endedAt: null,
  };
}

/**
 * Records one answer. Returns null when the session is not active, the card is
 * not the current card, or the card was already answered — the single guard
 * that makes duplicate submissions (rapid clicks and timer races) impossible.
 */
export function recordAnswer(params: {
  session: StudySession;
  card: Flashcard;
  knewIt: boolean;
  now: number;
  settings: Settings;
  timedOut?: boolean;
}): { session: StudySession; card: Flashcard } | null {
  const { session, card, now, settings } = params;
  if (session.status !== 'active') {
    return null;
  }
  if (currentCardId(session) !== card.id) {
    return null;
  }
  if (session.answers.some((answer) => answer.cardId === card.id)) {
    return null;
  }

  const timedOut = params.timedOut === true;
  const knewIt = timedOut ? false : params.knewIt;
  const updatedCard = applyAnswer(card, knewIt, now, settings);
  const answer: SessionAnswer = {
    cardId: card.id,
    knewIt,
    timedOut,
    answeredAt: now,
    boxBefore: card.box,
    boxAfter: updatedCard.box,
    nextReviewBefore: card.nextReviewAt,
    nextReviewAfter: updatedCard.nextReviewAt,
  };

  const nextIndex = session.currentIndex + 1;
  const completed = nextIndex >= session.cardIds.length;

  return {
    card: updatedCard,
    session: {
      ...session,
      answers: [...session.answers, answer],
      currentIndex: completed ? session.cardIds.length : nextIndex,
      status: completed ? 'completed' : 'active',
      endedAt: completed ? now : null,
    },
  };
}

export function endSessionEarly(session: StudySession, now: number): StudySession {
  if (session.status !== 'active') {
    return session;
  }
  return {
    ...session,
    status: 'ended-early',
    endedAt: now,
  };
}

export function sessionSummary(session: StudySession, now: number): SessionSummary {
  const correct = session.answers.filter((answer) => answer.knewIt).length;
  const answered = session.answers.length;
  const incorrect = answered - correct;
  const boxesChanged = session.answers.filter(
    (answer) => answer.boxBefore !== answer.boxAfter,
  ).length;
  const timedOut = session.answers.filter((answer) => answer.timedOut).length;
  const end = session.endedAt ?? now;

  return {
    totalCards: session.cardIds.length,
    answered,
    remaining: Math.max(0, session.cardIds.length - answered),
    correct,
    incorrect,
    successPercent: answered === 0 ? 0 : Math.round((correct / answered) * 100),
    durationMs: Math.max(0, end - session.startedAt),
    boxesChanged,
    timedOut,
  };
}

/**
 * Safely removes deleted cards from a session. Answers for the removed cards
 * are dropped as well, so the session progress stays consistent, and the
 * current position is adjusted to the next surviving card.
 */
export function removeCardsFromSession(
  session: StudySession,
  removedCardIds: readonly string[],
  now: number,
): StudySession {
  const removed = new Set(removedCardIds);
  const currentId = currentCardId(session);
  const removedBeforeCurrent = session.cardIds
    .slice(0, session.currentIndex + 1)
    .filter((id) => removed.has(id)).length;

  const cardIds = session.cardIds.filter((id) => !removed.has(id));
  const answers = session.answers.filter((answer) => !removed.has(answer.cardId));

  if (cardIds.length === 0) {
    return {
      ...session,
      cardIds,
      answers,
      currentIndex: 0,
      status: 'completed',
      endedAt: session.endedAt ?? now,
    };
  }

  const indexed = currentId === null ? -1 : cardIds.indexOf(currentId);
  const nextIndex = indexed >= 0 ? indexed : session.currentIndex - removedBeforeCurrent;
  const clamped = Math.min(Math.max(nextIndex, 0), cardIds.length - 1);

  return {
    ...session,
    cardIds,
    answers,
    currentIndex: clamped,
  };
}
