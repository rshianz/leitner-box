import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { EmptyState } from '../components/common/EmptyState';
import { ConfirmDialog } from '../components/common/Modal';
import { sessionSummary } from '../domain/session';
import type { SessionMode } from '../domain/models';
import { useApp, useDecksWithCounts } from '../state/store';
import { formatDateTime, formatDueLabel } from '../utils/date';

export function StudyHubPage() {
  const { state, dispatch, now } = useApp();
  const decks = useDecksWithCounts();
  const navigate = useNavigate();
  const [confirmEnd, setConfirmEnd] = useState(false);

  const active = state.session;
  const activeDeck = active ? state.decks.find((deck) => deck.id === active.deckId) : null;
  const activeSummary = active ? sessionSummary(active, now) : null;

  const startStudy = (deckId: string, mode: SessionMode) => {
    dispatch({ type: 'start-session', deckId, mode, now: Date.now() });
    navigate('/study/current');
  };

  return (
    <div className="page">
      <header className="page-header">
        <div>
          <p className="eyebrow">Practice</p>
          <h1>Study sessions</h1>
          <p className="page-description">
            Only cards that are due enter a session, oldest review first. Timed mode gives each card
            15 seconds.
          </p>
        </div>
      </header>

      {active && activeSummary ? (
        <section className="session-banner" aria-labelledby="active-session-title">
          <div>
            <p className="eyebrow">Unfinished session</p>
            <h2 id="active-session-title">{activeDeck?.name ?? 'Deleted deck'}</h2>
            <p className="muted">
              {activeSummary.answered} of {activeSummary.totalCards} cards answered ·{' '}
              {activeSummary.correct} correct · {activeSummary.incorrect} incorrect ·{' '}
              {active.mode === 'timed' ? 'Timed mode' : 'Normal mode'}
            </p>
          </div>
          <div className="button-row">
            <Link className="button button-primary" to="/study/current">
              Resume session
            </Link>
            <button
              type="button"
              className="button button-secondary"
              onClick={() => setConfirmEnd(true)}
            >
              End session
            </button>
          </div>
        </section>
      ) : null}

      <section className="panel" aria-labelledby="study-decks-title">
        <div className="panel-header">
          <h2 id="study-decks-title">Choose a deck</h2>
          <Link className="text-link" to="/decks">
            Manage decks
          </Link>
        </div>

        {decks.length === 0 ? (
          <EmptyState
            title="No decks to study"
            description="Create a deck with flashcards first. Study sessions only include cards that are due."
            action={
              <Link className="button button-primary" to="/decks">
                Create a deck
              </Link>
            }
          />
        ) : (
          <ul className="study-deck-list">
            {decks.map(({ deck, total, due, nextDue }) => (
              <li key={deck.id}>
                <div className="study-deck-main">
                  <Link className="deck-overview-name" to={`/decks/${deck.id}`}>
                    {deck.name}
                  </Link>
                  <p className="muted">
                    {total} {total === 1 ? 'card' : 'cards'} · {due} due
                    {due === 0 && nextDue !== null
                      ? ` · next review ${formatDueLabel(nextDue, now)}`
                      : ''}
                  </p>
                  {due === 0 && nextDue !== null ? (
                    <p className="muted small-text">{formatDateTime(nextDue)}</p>
                  ) : null}
                </div>
                <div className="button-row">
                  <button
                    type="button"
                    className="button button-small button-primary"
                    onClick={() => startStudy(deck.id, 'normal')}
                    disabled={due === 0 || active !== null}
                    title={
                      active
                        ? 'Finish or end the current session first'
                        : due === 0
                          ? 'No cards are due yet'
                          : undefined
                    }
                  >
                    Study
                  </button>
                  <button
                    type="button"
                    className="button button-small button-secondary"
                    onClick={() => startStudy(deck.id, 'timed')}
                    disabled={due === 0 || active !== null}
                    title={
                      active
                        ? 'Finish or end the current session first'
                        : due === 0
                          ? 'No cards are due yet'
                          : undefined
                    }
                  >
                    Timed (15s)
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="panel subtle-panel" aria-labelledby="how-study-works">
        <h2 id="how-study-works">How a session works</h2>
        <ul className="plain-list">
          <li>Reveal the answer, then choose “I knew it” or “I didn’t know it”.</li>
          <li>Correct answers move a card one box forward; wrong answers return it to Box 1.</li>
          <li>The next review date is scheduled from the destination box.</li>
          <li>
            You can end a session early. Answered cards keep their new schedule; unanswered cards
            stay untouched.
          </li>
          <li>
            Reloading the page resumes the unfinished session at the same card with all recorded
            answers.
          </li>
        </ul>
      </section>

      {confirmEnd ? (
        <ConfirmDialog
          title="End this session?"
          message="Recorded answers and their box changes are kept. Cards you have not answered stay exactly as they are."
          confirmLabel="End session"
          cancelLabel="Keep studying"
          onCancel={() => setConfirmEnd(false)}
          onConfirm={() => {
            dispatch({ type: 'end-session', now: Date.now() });
            setConfirmEnd(false);
            navigate('/study/results');
          }}
        />
      ) : null}
    </div>
  );
}
