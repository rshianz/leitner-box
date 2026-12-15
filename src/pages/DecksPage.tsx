import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ConfirmDialog, Modal } from '../components/common/Modal';
import { EmptyState } from '../components/common/EmptyState';
import type { Deck, SessionMode } from '../domain/models';
import { useApp, useDecksWithCounts } from '../state/store';
import { formatDueLabel } from '../utils/date';

function RenameDeckDialog({ deck, onClose }: { deck: Deck; onClose: () => void }) {
  const { state, dispatch } = useApp();
  const [name, setName] = useState(deck.name);
  const [error, setError] = useState<string | null>(null);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const trimmed = name.trim();
    if (trimmed.length === 0) {
      setError('A deck name cannot be empty.');
      return;
    }
    const duplicate = state.decks.some(
      (item) => item.id !== deck.id && item.name.trim().toLowerCase() === trimmed.toLowerCase(),
    );
    if (duplicate) {
      setError(`A deck named "${trimmed}" already exists.`);
      return;
    }
    dispatch({ type: 'rename-deck', deckId: deck.id, name: trimmed, now: Date.now() });
    onClose();
  };

  return (
    <Modal title="Rename deck" onClose={onClose} size="small">
      <form className="form" onSubmit={submit}>
        <div className="field">
          <label htmlFor="rename-deck-name">Deck name</label>
          <input
            id="rename-deck-name"
            value={name}
            onChange={(event) => {
              setName(event.target.value);
              setError(null);
            }}
            autoFocus
            aria-invalid={error !== null}
            aria-describedby={error ? 'rename-deck-error' : undefined}
          />
          {error ? (
            <p className="field-error" id="rename-deck-error" role="alert">
              {error}
            </p>
          ) : null}
        </div>
        <div className="form-actions">
          <button type="button" className="button button-ghost" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="button button-primary">
            Save name
          </button>
        </div>
      </form>
    </Modal>
  );
}

export function DecksPage() {
  const { state, dispatch } = useApp();
  const navigate = useNavigate();
  const decks = useDecksWithCounts();
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [renaming, setRenaming] = useState<Deck | null>(null);
  const [deleting, setDeleting] = useState<Deck | null>(null);

  const createDeck = (event: FormEvent) => {
    event.preventDefault();
    const trimmed = name.trim();
    if (trimmed.length === 0) {
      setError('A deck name cannot be empty.');
      return;
    }
    dispatch({ type: 'add-deck', name: trimmed, now: Date.now() });
    setName('');
    setError(null);
  };

  const startStudy = (deckId: string, mode: SessionMode, due: number) => {
    dispatch({ type: 'start-session', deckId, mode, now: Date.now() });
    // The reducer explains why nothing started; stay on this page in that case.
    if (due === 0 || state.session) {
      return;
    }
    navigate('/study/current');
  };

  return (
    <div className="page">
      <header className="page-header">
        <div>
          <p className="eyebrow">Library</p>
          <h1>Decks</h1>
          <p className="page-description">
            Create a subject collection, then manage its flashcards and study sessions.
          </p>
        </div>
      </header>

      <section className="panel" aria-labelledby="new-deck-title">
        <div className="panel-header">
          <h2 id="new-deck-title">Create a deck</h2>
        </div>
        <form className="inline-form" onSubmit={createDeck} noValidate>
          <div className="field field-grow">
            <label htmlFor="new-deck-name">Deck name</label>
            <input
              id="new-deck-name"
              value={name}
              onChange={(event) => {
                setName(event.target.value);
                setError(null);
              }}
              placeholder="e.g. Biology — Cell structure"
              aria-invalid={error !== null}
              aria-describedby={error ? 'new-deck-error' : undefined}
            />
            {error ? (
              <p className="field-error" id="new-deck-error" role="alert">
                {error}
              </p>
            ) : null}
          </div>
          <button type="submit" className="button button-primary">
            Create deck
          </button>
        </form>
      </section>

      {decks.length === 0 ? (
        <EmptyState
          title="No decks yet"
          description="Every deck holds its own flashcards, Leitner boxes and study sessions."
        />
      ) : (
        <ul className="deck-grid">
          {decks.map(({ deck, total, due, nextDue }) => (
            <li key={deck.id} className="deck-card">
              <div className="deck-card-header">
                <h2>{deck.name}</h2>
                <span className={due > 0 ? 'pill pill-due' : 'pill'}>{due} due</span>
              </div>
              <p className="muted">
                {total} {total === 1 ? 'flashcard' : 'flashcards'}
              </p>
              <p className="deck-card-next">
                {due > 0
                  ? 'Cards are ready for review.'
                  : nextDue !== null
                    ? `Next review ${formatDueLabel(nextDue, Date.now())}.`
                    : 'Add a flashcard to begin.'}
              </p>
              <div className="deck-card-actions">
                <Link className="button button-small button-secondary" to={`/decks/${deck.id}`}>
                  Open
                </Link>
                <button
                  type="button"
                  className="button button-small button-primary"
                  onClick={() => startStudy(deck.id, 'normal', due)}
                >
                  Study
                </button>
                <button
                  type="button"
                  className="button button-small button-secondary"
                  onClick={() => startStudy(deck.id, 'timed', due)}
                  title="15 seconds per card"
                >
                  Timed
                </button>
              </div>
              <div className="deck-card-links">
                <button
                  type="button"
                  className="text-button"
                  onClick={() => setRenaming(deck)}
                >
                  Rename
                </button>
                <button
                  type="button"
                  className="text-button text-button-danger"
                  onClick={() => setDeleting(deck)}
                >
                  Delete
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {renaming ? <RenameDeckDialog deck={renaming} onClose={() => setRenaming(null)} /> : null}

      {deleting ? (
        <ConfirmDialog
          title="Delete deck?"
          message={`"${deleting.name}", all of its flashcards and any unfinished session for this deck will be permanently deleted. This cannot be undone.`}
          confirmLabel="Delete deck"
          destructive
          onCancel={() => setDeleting(null)}
          onConfirm={() => {
            dispatch({ type: 'delete-deck', deckId: deleting.id, now: Date.now() });
            setDeleting(null);
          }}
        />
      ) : null}
    </div>
  );
}
