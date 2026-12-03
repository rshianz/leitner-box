import { useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { BoxBadge } from '../components/common/BoxBadge';
import { EmptyState } from '../components/common/EmptyState';
import { ConfirmDialog, Modal } from '../components/common/Modal';
import { parseCloze, renderClozeFullText } from '../domain/cloze';
import { isDue } from '../domain/leitner';
import type { Flashcard, SessionMode } from '../domain/models';
import { useApp } from '../state/store';
import { formatDateTime, formatDueLabel } from '../utils/date';

function AddCardDialog({ deckId, onClose }: { deckId: string; onClose: () => void }) {
  const { dispatch } = useApp();
  const [question, setQuestion] = useState('');
  const [answer, setAnswer] = useState('');
  const [error, setError] = useState<string | null>(null);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (question.trim().length === 0) {
      setError('The question cannot be empty.');
      return;
    }
    if (answer.trim().length === 0) {
      setError('The answer cannot be empty.');
      return;
    }
    dispatch({
      type: 'add-card',
      deckId,
      question,
      answer,
      now: Date.now(),
    });
    onClose();
  };

  return (
    <Modal title="Add a flashcard" onClose={onClose}>
      <form className="form" onSubmit={submit} noValidate>
        <div className="field">
          <label htmlFor="new-card-question">Question</label>
          <textarea
            id="new-card-question"
            value={question}
            onChange={(event) => {
              setQuestion(event.target.value);
              setError(null);
            }}
            rows={3}
            autoFocus
            aria-invalid={error !== null}
          />
        </div>
        <div className="field">
          <label htmlFor="new-card-answer">Answer</label>
          <textarea
            id="new-card-answer"
            value={answer}
            onChange={(event) => {
              setAnswer(event.target.value);
              setError(null);
            }}
            rows={3}
            aria-invalid={error !== null}
          />
        </div>
        <p className="field-hint">
          New cards start in Box 1 and are due immediately. Editing a card later never resets its
          schedule.
        </p>
        {error ? (
          <p className="field-error" role="alert">
            {error}
          </p>
        ) : null}
        <div className="form-actions">
          <button type="button" className="button button-ghost" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="button button-primary">
            Add card
          </button>
        </div>
      </form>
    </Modal>
  );
}

function AddClozeDialog({ deckId, onClose }: { deckId: string; onClose: () => void }) {
  const { dispatch } = useApp();
  const [text, setText] = useState('The capital of Iran is [[Tehran]].');
  const [error, setError] = useState<string | null>(null);

  const parsed = useMemo(() => (text.trim().length > 0 ? parseCloze(text) : null), [text]);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const result = parseCloze(text);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    dispatch({ type: 'create-cloze', deckId, text, now: Date.now() });
    onClose();
  };

  return (
    <Modal title="Add cloze cards" onClose={onClose}>
      <form className="form" onSubmit={submit} noValidate>
        <div className="field">
          <label htmlFor="cloze-text">Source text</label>
          <textarea
            id="cloze-text"
            value={text}
            onChange={(event) => {
              setText(event.target.value);
              setError(null);
            }}
            rows={4}
            autoFocus
            aria-describedby="cloze-help"
            aria-invalid={error !== null || (parsed !== null && !parsed.ok)}
          />
          <p className="field-hint" id="cloze-help">
            Wrap each hidden expression in double square brackets, for example{' '}
            <code>The [[CPU]] uses [[RAM]].</code> Every blank becomes one flashcard.
          </p>
        </div>

        {parsed && !parsed.ok ? (
          <p className="field-error" role="alert">
            {parsed.error}
          </p>
        ) : null}
        {parsed && parsed.ok ? (
          <div className="cloze-preview">
            <p className="cloze-preview-title">
              {parsed.blanks.length} {parsed.blanks.length === 1 ? 'card' : 'cards'} will be created
            </p>
            <ul>
              {parsed.blanks.map((blank) => (
                <li key={blank.key}>
                  Question hides <strong>{blank.text}</strong>
                </li>
              ))}
            </ul>
            <p className="muted">Full sentence: {renderClozeFullText(text)}</p>
          </div>
        ) : null}

        {error ? (
          <p className="field-error" role="alert">
            {error}
          </p>
        ) : null}

        <div className="form-actions">
          <button type="button" className="button button-ghost" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="button button-primary">
            Create cloze cards
          </button>
        </div>
      </form>
    </Modal>
  );
}

function EditCardDialog({ card, onClose }: { card: Flashcard; onClose: () => void }) {
  const { dispatch } = useApp();
  const [question, setQuestion] = useState(card.question);
  const [answer, setAnswer] = useState(card.answer);
  const [error, setError] = useState<string | null>(null);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (question.trim().length === 0) {
      setError('The question cannot be empty.');
      return;
    }
    if (answer.trim().length === 0) {
      setError('The answer cannot be empty.');
      return;
    }
    dispatch({
      type: 'update-card',
      cardId: card.id,
      question,
      answer,
      now: Date.now(),
    });
    onClose();
  };

  return (
    <Modal title="Edit flashcard" onClose={onClose}>
      <form className="form" onSubmit={submit} noValidate>
        <div className="field">
          <label htmlFor="edit-card-question">Question</label>
          <textarea
            id="edit-card-question"
            value={question}
            onChange={(event) => {
              setQuestion(event.target.value);
              setError(null);
            }}
            rows={3}
            autoFocus
          />
        </div>
        <div className="field">
          <label htmlFor="edit-card-answer">Answer</label>
          <textarea
            id="edit-card-answer"
            value={answer}
            onChange={(event) => {
              setAnswer(event.target.value);
              setError(null);
            }}
            rows={3}
          />
        </div>
        <p className="field-hint">
          This card stays in <BoxBadge box={card.box} /> with its current review date; editing text
          never resets scheduling.
        </p>
        {error ? (
          <p className="field-error" role="alert">
            {error}
          </p>
        ) : null}
        <div className="form-actions">
          <button type="button" className="button button-ghost" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="button button-primary">
            Save changes
          </button>
        </div>
      </form>
    </Modal>
  );
}

function EditClozeDialog({
  initialText,
  groupId,
  onClose,
}: {
  initialText: string;
  groupId: string;
  onClose: () => void;
}) {
  const { dispatch } = useApp();
  const [text, setText] = useState(initialText);
  const [error, setError] = useState<string | null>(null);
  const parsed = useMemo(() => parseCloze(text), [text]);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!parsed.ok) {
      setError(parsed.error);
      return;
    }
    dispatch({ type: 'update-cloze', groupId, text, now: Date.now() });
    onClose();
  };

  return (
    <Modal title="Edit cloze source text" onClose={onClose}>
      <form className="form" onSubmit={submit} noValidate>
        <div className="field">
          <label htmlFor="edit-cloze-text">Source text</label>
          <textarea
            id="edit-cloze-text"
            value={text}
            onChange={(event) => {
              setText(event.target.value);
              setError(null);
            }}
            rows={5}
            autoFocus
          />
          <p className="field-hint">
            Unchanged blanks keep their box and review date. New blanks become new cards, removed
            blanks are deleted.
          </p>
        </div>
        {!parsed.ok ? (
          <p className="field-error" role="alert">
            {parsed.error}
          </p>
        ) : (
          <div className="cloze-preview">
            <p className="cloze-preview-title">{parsed.blanks.length} blanks detected</p>
            <ul>
              {parsed.blanks.map((blank) => (
                <li key={blank.key}>{blank.text}</li>
              ))}
            </ul>
          </div>
        )}
        {error ? (
          <p className="field-error" role="alert">
            {error}
          </p>
        ) : null}
        <div className="form-actions">
          <button type="button" className="button button-ghost" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="button button-primary" disabled={!parsed.ok}>
            Save cloze text
          </button>
        </div>
      </form>
    </Modal>
  );
}

export function DeckDetailPage() {
  const { deckId } = useParams<{ deckId: string }>();
  const { state, dispatch, now } = useApp();
  const navigate = useNavigate();

  const [showAddCard, setShowAddCard] = useState(false);
  const [showAddCloze, setShowAddCloze] = useState(false);
  const [editingCard, setEditingCard] = useState<Flashcard | null>(null);
  const [deletingCard, setDeletingCard] = useState<Flashcard | null>(null);
  const [editingCloze, setEditingCloze] = useState<{ groupId: string; text: string } | null>(null);
  const [deletingDeck, setDeletingDeck] = useState(false);

  const deck = state.decks.find((item) => item.id === deckId);
  const cards = state.cards
    .filter((card) => card.deckId === deckId)
    .sort((left, right) => left.createdAt - right.createdAt);
  const dueCount = cards.filter((card) => isDue(card, now)).length;

  if (!deck || !deckId) {
    return (
      <div className="page">
        <EmptyState
          title="Deck not found"
          description="This deck may have been deleted. Return to the deck library to continue."
          action={
            <Link className="button button-primary" to="/decks">
              Back to decks
            </Link>
          }
        />
      </div>
    );
  }

  const startStudy = (mode: SessionMode) => {
    dispatch({ type: 'start-session', deckId, mode, now: Date.now() });
    navigate('/study/current');
  };

  return (
    <div className="page">
      <header className="page-header">
        <div>
          <p className="eyebrow">
            <Link className="text-link" to="/decks">
              Decks
            </Link>{' '}
            / {deck.name}
          </p>
          <h1>{deck.name}</h1>
          <p className="page-description">
            {cards.length} {cards.length === 1 ? 'flashcard' : 'flashcards'} · {dueCount} due now
          </p>
        </div>
        <div className="page-actions">
          <button
            type="button"
            className="button button-primary"
            onClick={() => startStudy('normal')}
          >
            Study deck
          </button>
          <button
            type="button"
            className="button button-secondary"
            onClick={() => startStudy('timed')}
          >
            Timed study
          </button>
          <Link className="button button-secondary" to={`/tests?deck=${deck.id}`}>
            Written test
          </Link>
        </div>
      </header>

      <section className="panel" aria-labelledby="deck-cards-title">
        <div className="panel-header">
          <h2 id="deck-cards-title">Flashcards</h2>
          <div className="button-row">
            <button
              type="button"
              className="button button-small button-secondary"
              onClick={() => setShowAddCloze(true)}
            >
              Add cloze cards
            </button>
            <button
              type="button"
              className="button button-small button-primary"
              onClick={() => setShowAddCard(true)}
            >
              Add flashcard
            </button>
          </div>
        </div>

        {cards.length === 0 ? (
          <EmptyState
            title="This deck is empty"
            description="Add a normal flashcard or generate several cloze cards from one sentence."
            action={
              <button
                type="button"
                className="button button-primary"
                onClick={() => setShowAddCard(true)}
              >
                Add the first card
              </button>
            }
          />
        ) : (
          <ul className="card-list">
            {cards.map((card) => {
              const due = isDue(card, now);
              return (
                <li key={card.id} className="card-list-item">
                  <div className="card-list-main">
                    <div className="card-list-tags">
                      <BoxBadge box={card.box} />
                      <span className={due ? 'pill pill-due' : 'pill'}>
                        {due ? 'Due' : 'Not due'}
                      </span>
                      {card.cloze ? <span className="pill pill-cloze">Cloze</span> : null}
                    </div>
                    <p className="card-question">{card.question}</p>
                    <p className="card-answer-preview">{card.answer}</p>
                    {card.cloze ? (
                      <p className="muted small-text">
                        Full sentence: {renderClozeFullText(card.cloze.text)}
                      </p>
                    ) : null}
                  </div>
                  <div className="card-list-side">
                    <span className="muted">{formatDueLabel(card.nextReviewAt, now)}</span>
                    <span className="muted small-text">
                      Next review {formatDateTime(card.nextReviewAt)}
                    </span>
                    <div className="button-row">
                      <button
                        type="button"
                        className="button button-small button-secondary"
                        onClick={() => setEditingCard(card)}
                      >
                        Edit
                      </button>
                      {card.cloze ? (
                        <button
                          type="button"
                          className="button button-small button-secondary"
                          onClick={() =>
                            card.cloze
                              ? setEditingCloze({
                                  groupId: card.cloze.groupId,
                                  text: card.cloze.text,
                                })
                              : undefined
                          }
                        >
                          Edit source
                        </button>
                      ) : null}
                      <button
                        type="button"
                        className="button button-small button-danger-ghost"
                        onClick={() => setDeletingCard(card)}
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section className="danger-zone">
        <div>
          <h2>Delete this deck</h2>
          <p className="muted">
            Removes the deck, its {cards.length} flashcards and any unfinished session for this
            deck. Other decks are not affected.
          </p>
        </div>
        <button
          type="button"
          className="button button-danger-ghost"
          onClick={() => setDeletingDeck(true)}
        >
          Delete deck
        </button>
      </section>

      {showAddCard ? (
        <AddCardDialog deckId={deckId} onClose={() => setShowAddCard(false)} />
      ) : null}
      {showAddCloze ? (
        <AddClozeDialog deckId={deckId} onClose={() => setShowAddCloze(false)} />
      ) : null}
      {editingCard ? (
        <EditCardDialog card={editingCard} onClose={() => setEditingCard(null)} />
      ) : null}
      {editingCloze ? (
        <EditClozeDialog
          groupId={editingCloze.groupId}
          initialText={editingCloze.text}
          onClose={() => setEditingCloze(null)}
        />
      ) : null}

      {deletingCard ? (
        <ConfirmDialog
          title="Delete flashcard?"
          message="This flashcard and any answers recorded for it in an unfinished session will be removed. This cannot be undone."
          confirmLabel="Delete card"
          destructive
          onCancel={() => setDeletingCard(null)}
          onConfirm={() => {
            dispatch({ type: 'delete-card', cardId: deletingCard.id, now: Date.now() });
            setDeletingCard(null);
          }}
        />
      ) : null}

      {deletingDeck ? (
        <ConfirmDialog
          title="Delete deck?"
          message={`"${deck.name}", all of its flashcards and any unfinished session for this deck will be permanently deleted.`}
          confirmLabel="Delete deck"
          destructive
          onCancel={() => setDeletingDeck(false)}
          onConfirm={() => {
            dispatch({ type: 'delete-deck', deckId: deck.id, now: Date.now() });
            navigate('/decks');
          }}
        />
      ) : null}
    </div>
  );
}
