import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { BoxBadge } from '../components/common/BoxBadge';
import { ConfirmDialog } from '../components/common/Modal';
import { renderClozeFullText } from '../domain/cloze';
import type { Flashcard, StudySession } from '../domain/models';
import { TIMED_CARD_MS, TIMER_WARNING_SECONDS } from '../domain/models';
import { recordAnswer, sessionSummary } from '../domain/session';
import { useApp } from '../state/store';
import { formatRemainingSeconds, isTimerWarning } from '../utils/date';

interface SessionSnapshot {
  session: StudySession;
  card: Flashcard;
}

interface HistoryEntry {
  before: SessionSnapshot;
  after: SessionSnapshot;
}

function StudyRunner({ session }: { session: StudySession }) {
  const { state, dispatch } = useApp();
  const navigate = useNavigate();
  const deck = state.decks.find((item) => item.id === session.deckId);

  const cardId = session.cardIds[session.currentIndex] ?? null;
  const card = cardId ? state.cards.find((item) => item.id === cardId) ?? null : null;

  const [revealed, setRevealed] = useState(false);
  const [remainingMs, setRemainingMs] = useState(TIMED_CARD_MS);
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [redoStack, setRedoStack] = useState<HistoryEntry[]>([]);
  const [confirmEnd, setConfirmEnd] = useState(false);

  const answeredRef = useRef(false);
  const timerStartRef = useRef(Date.now());

  const summary = sessionSummary(session, Date.now());
  const progressPercent =
    session.cardIds.length === 0
      ? 0
      : Math.round((summary.answered / session.cardIds.length) * 100);

  /** Clears UI state for a new card and restarts the timed window. */
  useEffect(() => {
    answeredRef.current = false;
    setRevealed(false);
    timerStartRef.current = Date.now();
    setRemainingMs(TIMED_CARD_MS);
  }, [session.id, session.currentIndex]);

  const submitAnswer = useCallback(
    (knewIt: boolean, timedOut: boolean) => {
      if (!card || answeredRef.current) {
        return;
      }
      if (!timedOut && !revealed) {
        return;
      }
      answeredRef.current = true;
      const answeredAt = Date.now();
      const result = recordAnswer({
        session,
        card,
        knewIt,
        now: answeredAt,
        settings: state.settings,
        timedOut,
      });
      if (!result) {
        answeredRef.current = false;
        return;
      }

      if (session.mode === 'normal') {
        setHistory((previous) => [
          ...previous,
          {
            before: { session, card },
            after: { session: result.session, card: result.card },
          },
        ]);
        setRedoStack([]);
      }

      dispatch({ type: 'apply-study', session: result.session, card: result.card });

      if (result.session.status !== 'active') {
        dispatch({ type: 'archive-session' });
        navigate('/study/results', { replace: true });
      }
    },
    [card, revealed, session, state.settings, dispatch, navigate],
  );

  /** Timestamp-based timer: tab throttling cannot make the countdown drift. */
  useEffect(() => {
    if (session.mode !== 'timed' || !card) {
      return;
    }
    const tick = () => {
      const left = Math.max(0, TIMED_CARD_MS - (Date.now() - timerStartRef.current));
      setRemainingMs(left);
      if (left === 0) {
        submitAnswer(false, true);
      }
    };
    tick();
    const intervalId = window.setInterval(tick, 200);
    const onVisibilityChange = () => {
      if (!document.hidden) {
        tick();
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [session.mode, card, submitAnswer]);

  const undo = () => {
    if (session.mode !== 'normal') {
      return;
    }
    const entry = history[history.length - 1];
    if (!entry) {
      return;
    }
    setHistory((previous) => previous.slice(0, -1));
    setRedoStack((previous) => [...previous, entry]);
    dispatch({ type: 'restore-study', session: entry.before.session, card: entry.before.card });
  };

  const redo = () => {
    if (session.mode !== 'normal') {
      return;
    }
    const entry = redoStack[redoStack.length - 1];
    if (!entry) {
      return;
    }
    setRedoStack((previous) => previous.slice(0, -1));
    setHistory((previous) => [...previous, entry]);
    dispatch({ type: 'restore-study', session: entry.after.session, card: entry.after.card });
  };

  const warning = session.mode === 'timed' && isTimerWarning(remainingMs);
  const timeLeftSeconds = Math.ceil(remainingMs / 1000);

  if (!card) {
    return (
      <div className="page">
        <header className="page-header">
          <div>
            <p className="eyebrow">Session</p>
            <h1>This session has no cards</h1>
            <p className="page-description">
              The remaining cards were deleted. End the session to see its results.
            </p>
          </div>
        </header>
        <button
          type="button"
          className="button button-primary"
          onClick={() => {
            dispatch({ type: 'end-session', now: Date.now() });
            navigate('/study/results', { replace: true });
          }}
        >
          End session
        </button>
      </div>
    );
  }

  return (
    <div className="page study-page">
      <header className="study-header">
        <div>
          <p className="eyebrow">
            <Link className="text-link" to="/study">
              Study
            </Link>{' '}
            / {deck?.name ?? 'Deleted deck'}
          </p>
          <h1>
            Card {session.currentIndex + 1} of {session.cardIds.length}
          </h1>
        </div>
        <div className="study-header-meta">
          <span className={session.mode === 'timed' ? 'pill pill-timed' : 'pill'}>
            {session.mode === 'timed' ? 'Timed · 15s per card' : 'Normal mode'}
          </span>
          <div className="study-counts">
            <span className="count-correct">{summary.correct} correct</span>
            <span className="count-incorrect">{summary.incorrect} incorrect</span>
          </div>
        </div>
      </header>

      <div className="progress-track" aria-label={`Session progress ${progressPercent}%`}>
        <span className="progress-fill" style={{ width: `${progressPercent}%` }} />
      </div>

      {session.mode === 'timed' ? (
        <div className={warning ? 'timer timer-warning' : 'timer'}>
          <div className="timer-row">
            <span className="timer-label">
              {remainingMs === 0 ? 'Time is up' : `Time left ${formatRemainingSeconds(remainingMs)}`}
            </span>
            {warning ? (
              <span className="timer-warning-text">Last {TIMER_WARNING_SECONDS} seconds</span>
            ) : null}
          </div>
          <div className="timer-track" aria-hidden="true">
            <span
              className="timer-fill"
              style={{ width: `${(remainingMs / TIMED_CARD_MS) * 100}%` }}
            />
          </div>
          <p className="visually-hidden" aria-live="polite">
            {warning ? `${Math.max(0, timeLeftSeconds)} seconds remaining` : ''}
          </p>
        </div>
      ) : null}

      <article className="study-card" aria-live="polite">
        <div className="study-card-tags">
          <BoxBadge box={card.box} />
          {card.cloze ? <span className="pill pill-cloze">Cloze</span> : null}
        </div>

        <h2 className="study-question">{card.question}</h2>

        {!revealed ? (
          <button
            type="button"
            className="button button-primary button-large"
            onClick={() => setRevealed(true)}
          >
            Reveal answer
          </button>
        ) : (
          <div className="study-answer-block">
            <p className="study-answer-label">Answer</p>
            <p className="study-answer">{card.answer}</p>
            {card.cloze ? (
              <p className="muted">Full sentence: {renderClozeFullText(card.cloze.text)}</p>
            ) : null}

            <div className="answer-actions">
              <button
                type="button"
                className="button button-success button-large"
                onClick={() => submitAnswer(true, false)}
                disabled={answeredRef.current}
              >
                I knew it
              </button>
              <button
                type="button"
                className="button button-danger button-large"
                onClick={() => submitAnswer(false, false)}
                disabled={answeredRef.current}
              >
                I didn’t know it
              </button>
            </div>
          </div>
        )}
      </article>

      <footer className="study-footer">
        <div className="button-row">
          <button
            type="button"
            className="button button-ghost"
            onClick={undo}
            disabled={session.mode === 'timed' || history.length === 0}
            title={
              session.mode === 'timed'
                ? 'Undo is not available in timed mode'
                : 'Restore the previous answer'
            }
          >
            Undo
          </button>
          <button
            type="button"
            className="button button-ghost"
            onClick={redo}
            disabled={session.mode === 'timed' || redoStack.length === 0}
            title={
              session.mode === 'timed'
                ? 'Redo is not available in timed mode'
                : 'Reapply the undone answer'
            }
          >
            Redo
          </button>
        </div>

        <button
          type="button"
          className="button button-secondary"
          onClick={() => setConfirmEnd(true)}
        >
          End session early
        </button>
      </footer>

      {confirmEnd ? (
        <ConfirmDialog
          title="End this session?"
          message="Recorded answers and their box changes are kept. Cards you have not answered stay as they are."
          confirmLabel="End session"
          cancelLabel="Keep studying"
          onCancel={() => setConfirmEnd(false)}
          onConfirm={() => {
            dispatch({ type: 'end-session', now: Date.now() });
            navigate('/study/results', { replace: true });
          }}
        />
      ) : null}
    </div>
  );
}

export function StudyPage() {
  const { state } = useApp();
  if (!state.session) {
    return <Navigate to="/study" replace />;
  }
  return <StudyRunner key={state.session.id} session={state.session} />;
}
