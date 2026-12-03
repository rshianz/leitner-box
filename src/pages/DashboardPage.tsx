import { Link } from 'react-router-dom';
import { BoxBadge } from '../components/common/BoxBadge';
import { EmptyState } from '../components/common/EmptyState';
import { boxCounts, dueCards, sortByOldestDue } from '../domain/leitner';
import { BOX_NUMBERS } from '../domain/models';
import { useApp, useDecksWithCounts } from '../state/store';
import { formatDateTime, formatDueLabel } from '../utils/date';

export function DashboardPage() {
  const { state, now } = useApp();
  const decks = useDecksWithCounts();
  const due = dueCards(state.cards, now);
  const dueList = sortByOldestDue(due).slice(0, 5);
  const counts = boxCounts(state.cards);
  const maxCount = Math.max(1, ...BOX_NUMBERS.map((box) => counts[box]));

  return (
    <div className="page">
      <header className="page-header">
        <div>
          <p className="eyebrow">Overview</p>
          <h1>Dashboard</h1>
          <p className="page-description">
            Your study queue, deck library and Leitner box distribution at a glance.
          </p>
        </div>
        <div className="page-actions">
          <Link className="button button-secondary" to="/decks">
            Manage decks
          </Link>
          <Link className="button button-primary" to="/study">
            Start studying
          </Link>
        </div>
      </header>

      <section className="stat-grid" aria-label="Application statistics">
        <article className="stat-card">
          <p className="stat-label">Decks</p>
          <p className="stat-value">{state.decks.length}</p>
          <p className="stat-note">Flashcard collections</p>
        </article>
        <article className="stat-card">
          <p className="stat-label">Flashcards</p>
          <p className="stat-value">{state.cards.length}</p>
          <p className="stat-note">Across all decks</p>
        </article>
        <article className="stat-card stat-card-accent">
          <p className="stat-label">Due now</p>
          <p className="stat-value">{due.length}</p>
          <p className="stat-note">
            {due.length === 0 ? 'Nothing waiting for review' : 'Ready for a study session'}
          </p>
        </article>
      </section>

      <div className="dashboard-grid">
        <section className="panel" aria-labelledby="box-distribution-title">
          <div className="panel-header">
            <h2 id="box-distribution-title">Box distribution</h2>
            <span className="muted">{state.cards.length} cards total</span>
          </div>

          {state.cards.length === 0 ? (
            <EmptyState
              title="No flashcards yet"
              description="Create a deck and add your first card to start building your study queue."
              action={
                <Link className="button button-primary" to="/decks">
                  Create a deck
                </Link>
              }
            />
          ) : (
            <ul className="box-chart">
              {BOX_NUMBERS.map((box) => (
                <li key={box}>
                  <div className="box-chart-label">
                    <BoxBadge box={box} />
                    <span className="muted">{counts[box]} cards</span>
                  </div>
                  <div className="meter" aria-hidden="true">
                    <span
                      className={`meter-fill box-fill-${box}`}
                      style={{ width: `${(counts[box] / maxCount) * 100}%` }}
                    />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="panel" aria-labelledby="due-cards-title">
          <div className="panel-header">
            <h2 id="due-cards-title">Due now</h2>
            <Link className="text-link" to="/cards">
              View all cards
            </Link>
          </div>

          {dueList.length === 0 ? (
            <p className="muted panel-empty">
              No cards are due right now. Future reviews will appear here automatically.
            </p>
          ) : (
            <ul className="due-list">
              {dueList.map((card) => {
                const deck = state.decks.find((item) => item.id === card.deckId);
                return (
                  <li key={card.id}>
                    <div className="due-list-main">
                      <span className="due-question">{card.question}</span>
                      <span className="muted">{deck?.name ?? 'Unknown deck'}</span>
                    </div>
                    <div className="due-list-meta">
                      <BoxBadge box={card.box} />
                      <span className="muted">{formatDueLabel(card.nextReviewAt, now)}</span>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>

      <section className="panel" aria-labelledby="decks-overview-title">
        <div className="panel-header">
          <h2 id="decks-overview-title">Deck overview</h2>
          <span className="muted">{formatDateTime(now)}</span>
        </div>
        {decks.length === 0 ? (
          <EmptyState
            title="Your library is empty"
            description="Decks group flashcards by subject. Create one to begin."
            action={
              <Link className="button button-primary" to="/decks">
                Go to decks
              </Link>
            }
          />
        ) : (
          <ul className="deck-overview-list">
            {decks.map(({ deck, total, due: dueCount, nextDue }) => (
              <li key={deck.id}>
                <div>
                  <Link className="deck-overview-name" to={`/decks/${deck.id}`}>
                    {deck.name}
                  </Link>
                  <p className="muted">
                    {total} {total === 1 ? 'card' : 'cards'} · {dueCount} due
                    {nextDue !== null && dueCount === 0
                      ? ` · next ${formatDueLabel(nextDue, now)}`
                      : ''}
                  </p>
                </div>
                <Link className="button button-small button-secondary" to={`/decks/${deck.id}`}>
                  Open
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
