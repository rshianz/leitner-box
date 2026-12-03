import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  useState,
} from 'react';
import type { Dispatch, ReactNode } from 'react';
import type {
  AppData,
  Flashcard,
  IntervalUnit,
  SessionMode,
  StudySession,
} from '../domain/models';
import {
  createClozeCards,
  parseCloze,
  reconcileClozeCards,
} from '../domain/cloze';
import {
  createSession,
  endSessionEarly,
  removeCardsFromSession,
} from '../domain/session';
import { isDue, nextDueAt } from '../domain/leitner';
import { loadData, saveData } from '../storage/persistence';
import { emptyAppData } from '../storage/validation';
import { createId } from '../utils/id';

export type NoticeTone = 'info' | 'success' | 'warning' | 'error';

export interface Notice {
  id: string;
  tone: NoticeTone;
  message: string;
}

export interface AppState extends AppData {
  notices: Notice[];
}

export type AppAction =
  | { type: 'add-deck'; name: string; now: number }
  | { type: 'rename-deck'; deckId: string; name: string; now: number }
  | { type: 'delete-deck'; deckId: string; now: number }
  | { type: 'add-card'; deckId: string; question: string; answer: string; now: number }
  | { type: 'update-card'; cardId: string; question: string; answer: string; now: number }
  | { type: 'delete-card'; cardId: string; now: number }
  | { type: 'create-cloze'; deckId: string; text: string; now: number }
  | { type: 'update-cloze'; groupId: string; text: string; now: number }
  | { type: 'start-session'; deckId: string; mode: SessionMode; now: number }
  | { type: 'apply-study'; session: StudySession; card: Flashcard }
  | { type: 'restore-study'; session: StudySession; card: Flashcard }
  | { type: 'end-session'; now: number }
  | { type: 'archive-session' }
  | { type: 'clear-last-session' }
  | { type: 'set-interval-unit'; unit: IntervalUnit }
  | { type: 'import-data'; data: AppData }
  | { type: 'reset-data' }
  | { type: 'notice'; tone: NoticeTone; message: string }
  | { type: 'dismiss-notice'; noticeId: string };

const NOTICE_LIMIT = 4;

function withNotice(state: AppState, tone: NoticeTone, message: string): AppState {
  const notice: Notice = { id: createId('notice'), tone, message };
  return { ...state, notices: [...state.notices, notice].slice(-NOTICE_LIMIT) };
}

function withoutNotice(state: AppState, noticeId: string): AppState {
  return { ...state, notices: state.notices.filter((notice) => notice.id !== noticeId) };
}

function findDeckNameConflict(
  decks: AppData['decks'],
  name: string,
  ignoreDeckId: string | null,
): boolean {
  const key = name.trim().toLowerCase();
  return decks.some(
    (deck) => deck.id !== ignoreDeckId && deck.name.trim().toLowerCase() === key,
  );
}

function replaceCard(cards: readonly Flashcard[], updated: Flashcard): Flashcard[] {
  return cards.map((card) => (card.id === updated.id ? updated : card));
}

/**
 * Removes deleted cards from the stored last-session summary as well, so an
 * exported file never contains answers for cards that no longer exist (which
 * strict import validation would reject).
 */
function cleanLastSession(
  session: StudySession | null,
  removedIds: readonly string[],
  now: number,
): StudySession | null {
  if (!session) {
    return null;
  }
  const touched =
    session.cardIds.some((id) => removedIds.includes(id)) ||
    session.answers.some((answer) => removedIds.includes(answer.cardId));
  if (!touched) {
    return session;
  }
  const cleaned = removeCardsFromSession(session, removedIds, now);
  if (cleaned.cardIds.length === 0) {
    return null;
  }
  // Summary sessions use the same invariant as stored sessions: the position
  // equals the number of recorded answers.
  return {
    ...cleaned,
    currentIndex: Math.min(cleaned.answers.length, cleaned.cardIds.length),
  };
}

function createInitialState(): AppState {
  if (typeof window === 'undefined') {
    return { ...emptyAppData(), notices: [] };
  }
  try {
    const loaded = loadData(window.localStorage);
    const notices: Notice[] = loaded.warnings.map((message) => ({
      id: createId('notice'),
      tone: 'warning',
      message,
    }));
    return { ...loaded.data, notices };
  } catch {
    return {
      ...emptyAppData(),
      notices: [
        {
          id: createId('notice'),
          tone: 'warning',
          message: 'LocalStorage is unavailable in this browser. Data will not persist.',
        },
      ],
    };
  }
}

export function reducer(state: AppState, action: AppAction): AppState {
  switch (action.type) {
    case 'add-deck': {
      const name = action.name.trim();
      if (name.length === 0) {
        return withNotice(state, 'error', 'A deck name cannot be empty.');
      }
      if (findDeckNameConflict(state.decks, name, null)) {
        return withNotice(state, 'error', `A deck named "${name}" already exists.`);
      }
      return withNotice(
        {
          ...state,
          decks: [
            ...state.decks,
            { id: createId('deck'), name, createdAt: action.now, updatedAt: action.now },
          ],
        },
        'success',
        `Deck "${name}" created.`,
      );
    }

    case 'rename-deck': {
      const name = action.name.trim();
      if (name.length === 0) {
        return withNotice(state, 'error', 'A deck name cannot be empty.');
      }
      if (findDeckNameConflict(state.decks, name, action.deckId)) {
        return withNotice(state, 'error', `A deck named "${name}" already exists.`);
      }
      const decks = state.decks.map((deck) =>
        deck.id === action.deckId ? { ...deck, name, updatedAt: action.now } : deck,
      );
      return withNotice({ ...state, decks }, 'success', 'Deck renamed.');
    }

    case 'delete-deck': {
      const decks = state.decks.filter((deck) => deck.id !== action.deckId);
      if (decks.length === state.decks.length) {
        return state;
      }
      const cards = state.cards.filter((card) => card.deckId !== action.deckId);
      return withNotice(
        {
          ...state,
          decks,
          cards,
          session: state.session?.deckId === action.deckId ? null : state.session,
          lastSession: state.lastSession?.deckId === action.deckId ? null : state.lastSession,
        },
        'success',
        'Deck and its flashcards were deleted.',
      );
    }

    case 'add-card': {
      const question = action.question.trim();
      const answer = action.answer.trim();
      if (question.length === 0) {
        return withNotice(state, 'error', 'The question cannot be empty.');
      }
      if (answer.length === 0) {
        return withNotice(state, 'error', 'The answer cannot be empty.');
      }
      const card: Flashcard = {
        id: createId('card'),
        deckId: action.deckId,
        question,
        answer,
        box: 1,
        nextReviewAt: action.now,
        createdAt: action.now,
        updatedAt: action.now,
        cloze: null,
      };
      return withNotice(
        { ...state, cards: [...state.cards, card] },
        'success',
        'Flashcard added.',
      );
    }

    case 'update-card': {
      const question = action.question.trim();
      const answer = action.answer.trim();
      if (question.length === 0) {
        return withNotice(state, 'error', 'The question cannot be empty.');
      }
      if (answer.length === 0) {
        return withNotice(state, 'error', 'The answer cannot be empty.');
      }
      const cards = state.cards.map((card) =>
        card.id === action.cardId
          ? { ...card, question, answer, updatedAt: action.now }
          : card,
      );
      return withNotice({ ...state, cards }, 'success', 'Flashcard updated.');
    }

    case 'delete-card': {
      const target = state.cards.find((card) => card.id === action.cardId);
      if (!target) {
        return state;
      }
      const cards = state.cards.filter((card) => card.id !== action.cardId);
      const session = state.session
        ? removeCardsFromSession(state.session, [action.cardId], action.now)
        : null;
      const lastSession = cleanLastSession(
        state.lastSession,
        [action.cardId],
        action.now,
      );
      return withNotice(
        { ...state, cards, session, lastSession },
        'success',
        'Flashcard deleted.',
      );
    }

    case 'create-cloze': {
      const parsed = parseCloze(action.text);
      if (!parsed.ok) {
        return withNotice(state, 'error', parsed.error);
      }
      if (parsed.blanks.length === 0) {
        return withNotice(state, 'error', 'Add at least one blank.');
      }
      const cards = createClozeCards({
        text: action.text,
        deckId: action.deckId,
        now: action.now,
      });
      return withNotice(
        { ...state, cards: [...state.cards, ...cards] },
        'success',
        `${cards.length} cloze ${cards.length === 1 ? 'card' : 'cards'} created.`,
      );
    }

    case 'update-cloze': {
      const groupCards = state.cards.filter(
        (card) => card.cloze?.groupId === action.groupId,
      );
      if (groupCards.length === 0) {
        return withNotice(state, 'error', 'This cloze group no longer exists.');
      }
      const result = reconcileClozeCards({
        existing: groupCards,
        text: action.text,
        deckId: groupCards[0]?.deckId ?? 'unknown',
        now: action.now,
      });
      if (!result.ok) {
        return withNotice(state, 'error', result.error);
      }
      const groupIds = new Set(groupCards.map((card) => card.id));
      const others = state.cards.filter((card) => !groupIds.has(card.id));
      const session = state.session
        ? removeCardsFromSession(state.session, result.removedIds, action.now)
        : null;
      const lastSession = cleanLastSession(
        state.lastSession,
        result.removedIds,
        action.now,
      );
      const parts: string[] = [];
      if (result.addedCount > 0) {
        parts.push(`${result.addedCount} added`);
      }
      if (result.removedCount > 0) {
        parts.push(`${result.removedCount} removed`);
      }
      const detail = parts.length > 0 ? ` (${parts.join(', ')})` : '';
      return withNotice(
        {
          ...state,
          cards: [...others, ...result.cards],
          session,
          lastSession,
        },
        'success',
        `Cloze cards updated${detail}. Unchanged cards kept their schedule.`,
      );
    }

    case 'start-session': {
      if (state.session) {
        return withNotice(
          state,
          'error',
          'An unfinished session already exists. Resume or end it first.',
        );
      }
      if (!state.decks.some((deck) => deck.id === action.deckId)) {
        return withNotice(state, 'error', 'That deck no longer exists.');
      }
      const session = createSession({
        id: createId('session'),
        deckId: action.deckId,
        cards: state.cards,
        mode: action.mode,
        now: action.now,
      });
      if (!session) {
        const deckCards = state.cards.filter((card) => card.deckId === action.deckId);
        const next = nextDueAt(deckCards);
        const message =
          next === null
            ? 'This deck has no cards to study yet.'
            : `No cards are due. The next review is ${new Date(next).toLocaleString()}.`;
        return withNotice(state, 'info', message);
      }
      return { ...state, session, lastSession: null };
    }

    case 'apply-study':
    case 'restore-study': {
      return {
        ...state,
        session: action.session,
        cards: replaceCard(state.cards, action.card),
      };
    }

    case 'end-session': {
      if (!state.session) {
        return state;
      }
      const ended = endSessionEarly(state.session, action.now);
      return {
        ...state,
        session: null,
        lastSession: ended,
      };
    }

    case 'archive-session': {
      if (!state.session) {
        return state;
      }
      return { ...state, lastSession: state.session, session: null };
    }

    case 'clear-last-session': {
      return { ...state, lastSession: null };
    }

    case 'set-interval-unit': {
      return {
        ...state,
        settings: { ...state.settings, intervalUnit: action.unit },
      };
    }

    case 'import-data': {
      return withNotice(
        {
          ...state,
          decks: action.data.decks,
          cards: action.data.cards,
          settings: action.data.settings,
          session: action.data.session,
          lastSession: action.data.lastSession,
        },
        'success',
        `Imported ${action.data.decks.length} decks and ${action.data.cards.length} flashcards.`,
      );
    }

    case 'reset-data': {
      return withNotice(
        { ...emptyAppData(), notices: state.notices },
        'success',
        'All application data was cleared.',
      );
    }

    case 'notice': {
      return withNotice(state, action.tone, action.message);
    }

    case 'dismiss-notice': {
      return withoutNotice(state, action.noticeId);
    }

    default:
      return state;
  }
}

interface AppContextValue {
  state: AppState;
  dispatch: Dispatch<AppAction>;
  now: number;
}

const AppContext = createContext<AppContextValue | null>(null);

/** Re-renders periodically so due counts stay accurate while the page is open. */
function useCurrentTime(intervalMs: number): number {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const tick = () => setNow(Date.now());
    const id = window.setInterval(tick, intervalMs);
    const onVisibility = () => {
      if (!document.hidden) {
        tick();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [intervalMs]);

  return now;
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(reducer, undefined, createInitialState);
  // The tick forces a periodic re-render so due counts stay accurate; reading
  // Date.now() at render time keeps freshly created cards immediately due.
  const tick = useCurrentTime(15_000);
  const now = Math.max(tick, Date.now());

  useEffect(() => {
    const result = saveData(window.localStorage, {
      decks: state.decks,
      cards: state.cards,
      settings: state.settings,
      session: state.session,
      lastSession: state.lastSession,
    });
    if (!result.ok) {
      dispatch({ type: 'notice', tone: 'error', message: result.error });
    }
  }, [state.decks, state.cards, state.settings, state.session, state.lastSession]);

  const value = useMemo(() => ({ state, dispatch, now }), [state, now]);

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppContextValue {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useApp must be used inside AppProvider');
  }
  return context;
}

export function useDecksWithCounts() {
  const { state, now } = useApp();
  return useMemo(
    () =>
      state.decks.map((deck) => {
        const cards = state.cards.filter((card) => card.deckId === deck.id);
        return {
          deck,
          total: cards.length,
          due: cards.filter((card) => isDue(card, now)).length,
          nextDue: nextDueAt(cards),
        };
      }),
    [state.decks, state.cards, now],
  );
}

