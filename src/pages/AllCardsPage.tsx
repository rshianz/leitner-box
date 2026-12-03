import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { BoxBadge } from '../components/common/BoxBadge';
import { EmptyState } from '../components/common/EmptyState';
import { isDue } from '../domain/leitner';
import { useApp } from '../state/store';
import { formatDateTime, formatDueLabel } from '../utils/date';

type StatusFilter = 'all' | 'due' | 'not-due';

const STATUS_OPTIONS: ReadonlyArray<{ value: StatusFilter; label: string }> = [
  { value: 'all', label: 'All cards' },
  { value: 'due', label: 'Due' },
  { value: 'not-due', label: 'Not due' },
];

export function AllCardsPage() {
  const { state, now } = useApp();
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<StatusFilter>('all');

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    return state.cards.filter((card) => {
      const matchesQuery =
        query.length === 0 ||
        card.question.toLowerCase().includes(query) ||
        card.answer.toLowerCase().includes(query);
      if (!matchesQuery) {
        return false;
      }
      if (status === 'due') {
        return isDue(card, now);
      }
      if (status === 'not-due') {
        return !isDue(card, now);
      }
      return true;
    });
  }, [state.cards, search, status, now]);

  const filtersActive = search.trim().length > 0 || status !== 'all';

  return (
    <div className="page">
      <header className="page-header">
        <div>
          <p className="eyebrow">Library</p>
          <h1>All cards</h1>
          <p className="page-description">
            Search every question and answer, then narrow the list by review status.
          </p>
        </div>
      </header>

      <section className="panel filter-panel" aria-label="Search and filters">
        <div className="filter-grid">
          <div className="field field-grow">
            <label htmlFor="card-search">Search questions and answers</label>
            <input
              id="card-search"
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Type to search…"
            />
          </div>
          <div className="field">
            <label htmlFor="card-status">Review status</label>
            <select
              id="card-status"
              value={status}
              onChange={(event) => {
                const value = event.target.value;
                if (value === 'all' || value === 'due' || value === 'not-due') {
                  setStatus(value);
                }
              }}
            >
              {STATUS_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>
          <div className="field field-actions">
            <button
              type="button"
              className="button button-ghost"
              onClick={() => {
                setSearch('');
                setStatus('all');
              }}
              disabled={!filtersActive}
            >
              Clear filters
            </button>
          </div>
        </div>
        <p className="muted" aria-live="polite">
          Showing {filtered.length} of {state.cards.length} cards
          {filtersActive ? ' (filtered)' : ''}.
        </p>
      </section>

      {state.cards.length === 0 ? (
        <EmptyState
          title="No flashcards yet"
          description="Create a deck and add cards to see them in this list."
          action={
            <Link className="button button-primary" to="/decks">
              Go to decks
            </Link>
          }
        />
      ) : filtered.length === 0 ? (
        <EmptyState
          title="No cards match"
          description="Try a different search term or switch the review-status filter back to all cards."
          action={
            <button
              type="button"
              className="button button-secondary"
              onClick={() => {
                setSearch('');
                setStatus('all');
              }}
            >
              Clear filters
            </button>
          }
        />
      ) : (
        <ul className="card-list">
          {filtered.map((card) => {
            const deck = state.decks.find((item) => item.id === card.deckId);
            const due = isDue(card, now);
            return (
              <li key={card.id} className="card-list-item">
                <div className="card-list-main">
                  <div className="card-list-tags">
                    <BoxBadge box={card.box} />
                    <span className={due ? 'pill pill-due' : 'pill'}>{due ? 'Due' : 'Not due'}</span>
                    <Link className="text-link" to={`/decks/${card.deckId}`}>
                      {deck?.name ?? 'Unknown deck'}
                    </Link>
                  </div>
                  <p className="card-question">{card.question}</p>
                  <p className="card-answer-preview">{card.answer}</p>
                </div>
                <div className="card-list-side">
                  <span className="muted">{formatDueLabel(card.nextReviewAt, now)}</span>
                  <span className="muted small-text">{formatDateTime(card.nextReviewAt)}</span>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
