import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { EmptyState } from '../components/common/EmptyState';
import type { Flashcard } from '../domain/models';
import {
  isWrittenAnswerCorrect,
  summarizeWrittenTest,
} from '../domain/writtenTest';
import type { WrittenTestEntry } from '../domain/writtenTest';
import { useApp } from '../state/store';

type Phase = 'idle' | 'running' | 'finished';

export function WrittenTestPage() {
  const { state } = useApp();
  const [searchParams] = useSearchParams();
  const requestedDeck = searchParams.get('deck');
  const initialDeck =
    requestedDeck && state.decks.some((deck) => deck.id === requestedDeck)
      ? requestedDeck
      : state.decks[0]?.id ?? '';

  const [deckId, setDeckId] = useState(initialDeck);
  const [phase, setPhase] = useState<Phase>('idle');
  const [questions, setQuestions] = useState<Flashcard[]>([]);
  const [index, setIndex] = useState(0);
  const [input, setInput] = useState('');
  const [entries, setEntries] = useState<WrittenTestEntry[]>([]);
  const [lastEntry, setLastEntry] = useState<WrittenTestEntry | null>(null);
  const [error, setError] = useState<string | null>(null);

  const deck = state.decks.find((item) => item.id === deckId);
  const current = questions[index];
  const summary = summarizeWrittenTest(entries);

  const startTest = () => {
    if (!deck) {
      setError('Choose a deck to start a written test.');
      return;
    }
    const cards = state.cards
      .filter((card) => card.deckId === deck.id)
      .sort((left, right) => left.createdAt - right.createdAt);
    if (cards.length === 0) {
      setError('This deck has no flashcards yet.');
      return;
    }
    setQuestions(cards);
    setEntries([]);
    setLastEntry(null);
    setIndex(0);
    setInput('');
    setError(null);
    setPhase('running');
  };

  const submitAnswer = (event: FormEvent) => {
    event.preventDefault();
    if (!current || lastEntry) {
      return;
    }
    const entry: WrittenTestEntry = {
      cardId: current.id,
      question: current.question,
      userAnswer: input,
      correctAnswer: current.answer,
      isCorrect: isWrittenAnswerCorrect(input, current.answer),
    };
    setEntries((previous) => [...previous, entry]);
    setLastEntry(entry);
  };

  const nextCard = () => {
    setLastEntry(null);
    setInput('');
    if (index + 1 >= questions.length) {
      setPhase('finished');
      return;
    }
    setIndex(index + 1);
  };

  const resetTest = () => {
    setPhase('idle');
    setQuestions([]);
    setEntries([]);
    setLastEntry(null);
    setIndex(0);
    setInput('');
    setError(null);
  };

  if (phase === 'running' && current) {
    return (
      <div className="page">
        <header className="study-header">
          <div>
            <p className="eyebrow">Written test</p>
            <h1>
              Question {index + 1} of {questions.length}
            </h1>
          </div>
          <button type="button" className="button button-ghost" onClick={resetTest}>
            Stop test
          </button>
        </header>

        <div className="progress-track" aria-label={`Test progress`}>
          <span
            className="progress-fill"
            style={{ width: `${Math.round((entries.length / questions.length) * 100)}%` }}
          />
        </div>

        <article className="study-card">
          <p className="study-answer-label">Question</p>
          <h2 className="study-question">{current.question}</h2>

          <form className="form" onSubmit={submitAnswer}>
            <div className="field">
              <label htmlFor="written-answer">Your answer</label>
              <textarea
                id="written-answer"
                value={input}
                onChange={(event) => setInput(event.target.value)}
                rows={3}
                readOnly={lastEntry !== null}
                autoFocus
              />
            </div>
            {!lastEntry ? (
              <button type="submit" className="button button-primary button-large">
                Submit answer
              </button>
            ) : null}
          </form>

          {lastEntry ? (
            <div
              className={
                lastEntry.isCorrect
                  ? 'test-feedback test-feedback-correct'
                  : 'test-feedback test-feedback-wrong'
              }
              role="status"
            >
              <p className="test-feedback-title">
                {lastEntry.isCorrect ? '✓ Correct' : '✕ Incorrect'}
              </p>
              <p>
                <span className="muted">Your answer: </span>
                {lastEntry.userAnswer.trim().length > 0 ? lastEntry.userAnswer : '(blank)'}
              </p>
              <p>
                <span className="muted">Correct answer: </span>
                {lastEntry.correctAnswer}
              </p>
              <p className="muted">
                Written tests never change Leitner boxes or review dates.
              </p>
              <button type="button" className="button button-primary" onClick={nextCard}>
                {index + 1 >= questions.length ? 'See results' : 'Next question'}
              </button>
            </div>
          ) : null}
        </article>
      </div>
    );
  }

  if (phase === 'finished') {
    const incorrect = entries.filter((entry) => !entry.isCorrect);
    return (
      <div className="page">
        <header className="page-header">
          <div>
            <p className="eyebrow">Written test complete</p>
            <h1>{deck?.name ?? 'Deck'}</h1>
            <p className="page-description">
              This practice test did not modify any Leitner box or review date.
            </p>
          </div>
          <div className="page-actions">
            <button type="button" className="button button-secondary" onClick={resetTest}>
              Choose another deck
            </button>
            <button type="button" className="button button-primary" onClick={startTest}>
              Retake test
            </button>
          </div>
        </header>

        <section className="stat-grid" aria-label="Written test statistics">
          <article className="stat-card">
            <p className="stat-label">Correct</p>
            <p className="stat-value stat-success">{summary.correct}</p>
          </article>
          <article className="stat-card">
            <p className="stat-label">Incorrect</p>
            <p className="stat-value stat-danger">{summary.incorrect}</p>
          </article>
          <article className="stat-card">
            <p className="stat-label">Success rate</p>
            <p className="stat-value">{summary.successPercent}%</p>
          </article>
        </section>

        <section className="panel" aria-labelledby="written-review-title">
          <div className="panel-header">
            <h2 id="written-review-title">Review incorrect answers</h2>
            <span className="muted">
              {incorrect.length} {incorrect.length === 1 ? 'mistake' : 'mistakes'}
            </span>
          </div>
          {incorrect.length === 0 ? (
            <p className="muted panel-empty">
              Every answer was correct. Try a timed study session to keep the schedule moving.
            </p>
          ) : (
            <ul className="incorrect-list">
              {incorrect.map((entry) => (
                <li key={entry.cardId}>
                  <p className="card-question">{entry.question}</p>
                  <p>
                    <span className="muted">Your answer: </span>
                    {entry.userAnswer.trim().length > 0 ? entry.userAnswer : '(blank)'}
                  </p>
                  <p>
                    <span className="muted">Correct answer: </span>
                    {entry.correctAnswer}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    );
  }

  return (
    <div className="page">
      <header className="page-header">
        <div>
          <p className="eyebrow">Practice</p>
          <h1>Written test</h1>
          <p className="page-description">
            Type an answer for every card in a deck. Comparison ignores only leading and trailing
            whitespace, and scheduling is never changed.
          </p>
        </div>
      </header>

      {state.decks.length === 0 ? (
        <EmptyState
          title="No decks available"
          description="Create a deck with flashcards before starting a written test."
          action={
            <Link className="button button-primary" to="/decks">
              Go to decks
            </Link>
          }
        />
      ) : (
        <section className="panel" aria-labelledby="start-test-title">
          <div className="panel-header">
            <h2 id="start-test-title">Start a written test</h2>
          </div>
          <div className="inline-form">
            <div className="field field-grow">
              <label htmlFor="test-deck">Deck</label>
              <select
                id="test-deck"
                value={deckId}
                onChange={(event) => {
                  setDeckId(event.target.value);
                  setError(null);
                }}
              >
                {state.decks.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name}
                  </option>
                ))}
              </select>
              <p className="field-hint">
                {deck
                  ? `${state.cards.filter((card) => card.deckId === deck.id).length} flashcards in this deck.`
                  : 'Select a deck.'}
              </p>
            </div>
            <button type="button" className="button button-primary" onClick={startTest}>
              Start test
            </button>
          </div>
          {error ? (
            <p className="field-error" role="alert">
              {error}
            </p>
          ) : null}
        </section>
      )}
    </div>
  );
}
