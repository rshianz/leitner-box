import { Link, useNavigate } from 'react-router-dom';
import { EmptyState } from '../components/common/EmptyState';
import { BoxBadge } from '../components/common/BoxBadge';
import { isDue } from '../domain/leitner';
import { sessionSummary } from '../domain/session';
import { useApp } from '../state/store';
import { formatDuration } from '../utils/date';

export function SessionResultPage() {
  const { state, dispatch, now } = useApp();
  const navigate = useNavigate();
  const session = state.lastSession;

  if (!session) {
    return (
      <div className="page">
        <EmptyState
          title="No session results yet"
          description="Complete a study session, or end one early, to see its results here."
          action={
            <Link className="button button-primary" to="/study">
              Go to study sessions
            </Link>
          }
        />
      </div>
    );
  }

  const summary = sessionSummary(session, now);
  const deck = state.decks.find((item) => item.id === session.deckId);
  const deckCards = state.cards.filter((card) => card.deckId === session.deckId);
  const dueCount = deckCards.filter((card) => isDue(card, now)).length;
  const isTimed = session.mode === 'timed';

  return (
    <div className="page">
      <header className="page-header">
        <div>
          <p className="eyebrow">
            {session.status === 'completed' ? 'Session complete' : 'Session ended early'}
          </p>
          <h1>{deck?.name ?? 'Deleted deck'}</h1>
          <p className="page-description">
            {summary.answered} of {summary.totalCards} cards answered
            {isTimed ? ' in timed mode' : ' in normal mode'}.
          </p>
        </div>
        <div className="page-actions">
          <Link className="button button-secondary" to="/study">
            Back to study
          </Link>
          <button
            type="button"
            className="button button-primary"
            disabled={dueCount === 0 || !deck}
            title={dueCount === 0 ? 'No cards are due right now' : undefined}
            onClick={() => {
              if (!deck) {
                return;
              }
              dispatch({ type: 'start-session', deckId: deck.id, mode: 'normal', now: Date.now() });
              navigate('/study/current');
            }}
          >
            Study due cards ({dueCount})
          </button>
        </div>
      </header>

      <section className="stat-grid" aria-label="Session statistics">
        <article className="stat-card">
          <p className="stat-label">Correct</p>
          <p className="stat-value stat-success">{summary.correct}</p>
          <p className="stat-note">Answers you knew</p>
        </article>
        <article className="stat-card">
          <p className="stat-label">Incorrect</p>
          <p className="stat-value stat-danger">{summary.incorrect}</p>
          <p className="stat-note">Answers to review again</p>
        </article>
        <article className="stat-card">
          <p className="stat-label">Success rate</p>
          <p className="stat-value">{summary.successPercent}%</p>
          <p className="stat-note">Of answered cards</p>
        </article>
        <article className="stat-card">
          <p className="stat-label">Duration</p>
          <p className="stat-value">{formatDuration(summary.durationMs)}</p>
          <p className="stat-note">Time spent in the session</p>
        </article>
      </section>

      <section className="panel" aria-labelledby="result-details-title">
        <div className="panel-header">
          <h2 id="result-details-title">Details</h2>
          <span className="muted">
            {summary.boxesChanged} {summary.boxesChanged === 1 ? 'card' : 'cards'} changed box
          </span>
        </div>
        <dl className="detail-grid">
          <div>
            <dt>Cards reviewed</dt>
            <dd>{summary.answered}</dd>
          </div>
          <div>
            <dt>Cards skipped</dt>
            <dd>{summary.remaining}</dd>
          </div>
          <div>
            <dt>Box changes</dt>
            <dd>{summary.boxesChanged}</dd>
          </div>
          {isTimed ? (
            <div>
              <dt>Timed out</dt>
              <dd>{summary.timedOut}</dd>
            </div>
          ) : null}
        </dl>
      </section>

      <section className="panel" aria-labelledby="answer-log-title">
        <div className="panel-header">
          <h2 id="answer-log-title">Answer log</h2>
          <span className="muted">{summary.answered} answers</span>
        </div>
        {session.answers.length === 0 ? (
          <p className="muted panel-empty">
            No answers were recorded before the session ended. No card schedules were changed.
          </p>
        ) : (
          <ul className="result-answer-list">
            {session.answers.map((answer, index) => {
              const card = state.cards.find((item) => item.id === answer.cardId);
              return (
                <li key={`${answer.cardId}-${answer.answeredAt}-${index}`}>
                  <div className="result-answer-main">
                    <div className="card-list-tags">
                      <span className={answer.knewIt ? 'pill pill-correct' : 'pill pill-wrong'}>
                        {answer.timedOut ? 'Timed out' : answer.knewIt ? 'Correct' : 'Incorrect'}
                      </span>
                      <BoxBadge box={answer.boxBefore} />
                      <span className="muted">→</span>
                      <BoxBadge box={answer.boxAfter} />
                    </div>
                    <p className="card-question">{card?.question ?? 'This card was deleted.'}</p>
                  </div>
                  {answer.boxBefore !== answer.boxAfter ? (
                    <span className="muted small-text">Box changed</span>
                  ) : (
                    <span className="muted small-text">Box unchanged</span>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
