import { useState } from 'react';
import type { ChangeEvent } from 'react';
import { ConfirmDialog } from '../components/common/Modal';
import { BOX_NUMBERS, TIMED_CARD_SECONDS } from '../domain/models';
import type { AppData } from '../domain/models';
import { useApp } from '../state/store';
import { exportData, importData } from '../storage/transfer';
import { formatFileDate, formatInterval } from '../utils/date';

export function SettingsPage() {
  const { state, dispatch } = useApp();
  const [importError, setImportError] = useState<string | null>(null);
  const [importSuccess, setImportSuccess] = useState<string | null>(null);
  const [pendingImport, setPendingImport] = useState<AppData | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  const handleExport = () => {
    const data: AppData = {
      decks: state.decks,
      cards: state.cards,
      settings: state.settings,
      session: state.session,
      lastSession: state.lastSession,
    };
    const json = exportData(data, Date.now());
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `leitner-box-${formatFileDate(new Date())}.json`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
    setImportSuccess('Export downloaded. The file includes decks, cards, schedule and settings.');
  };

  const handleImportFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) {
      return;
    }
    setImportError(null);
    setImportSuccess(null);
    try {
      const text = await file.text();
      const result = importData(text);
      if (!result.ok) {
        setImportError(result.error);
        return;
      }
      if (state.decks.length > 0 || state.cards.length > 0) {
        setPendingImport(result.data);
        return;
      }
      dispatch({ type: 'import-data', data: result.data });
      setImportSuccess(
        `Imported ${result.data.decks.length} decks and ${result.data.cards.length} flashcards.`,
      );
    } catch {
      setImportError('The selected file could not be read.');
    }
  };

  const unit = state.settings.intervalUnit;

  return (
    <div className="page">
      <header className="page-header">
        <div>
          <p className="eyebrow">Preferences</p>
          <h1>Settings</h1>
          <p className="page-description">
            Review intervals, timed mode and local data. Changes save automatically.
          </p>
        </div>
      </header>

      <section className="panel" aria-labelledby="intervals-title">
        <div className="panel-header">
          <h2 id="intervals-title">Review intervals</h2>
          <span className="muted">Boxes 1–5</span>
        </div>

        <fieldset className="fieldset">
          <legend>Interval unit</legend>
          <div className="radio-grid">
            <label className={unit === 'days' ? 'radio-card radio-card-active' : 'radio-card'}>
              <input
                type="radio"
                name="interval-unit"
                value="days"
                checked={unit === 'days'}
                onChange={() => dispatch({ type: 'set-interval-unit', unit: 'days' })}
              />
              <span>
                <strong>Days</strong>
                <small>Normal spaced repetition schedule</small>
              </span>
            </label>
            <label className={unit === 'minutes' ? 'radio-card radio-card-active' : 'radio-card'}>
              <input
                type="radio"
                name="interval-unit"
                value="minutes"
                checked={unit === 'minutes'}
                onChange={() => dispatch({ type: 'set-interval-unit', unit: 'minutes' })}
              />
              <span>
                <strong>Minutes</strong>
                <small>Testing mode for quickly checking the algorithm</small>
              </span>
            </label>
          </div>
        </fieldset>

        <table className="interval-table">
          <caption className="visually-hidden">Review interval for each Leitner box</caption>
          <thead>
            <tr>
              <th scope="col">Box</th>
              <th scope="col">Review interval</th>
            </tr>
          </thead>
          <tbody>
            {BOX_NUMBERS.map((box) => (
              <tr key={box}>
                <th scope="row">Box {box}</th>
                <td>{formatInterval(state.settings.intervals[box], unit)}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <p className="field-hint">
          Answers use the interval of the card’s destination box. Changing the unit affects future
          answers only; review dates already stored are never rewritten.
        </p>
      </section>

      <section className="panel" aria-labelledby="timed-title">
        <div className="panel-header">
          <h2 id="timed-title">Timed study mode</h2>
          <span className="pill">Optional</span>
        </div>
        <p>
          Timed sessions give each card <strong>{TIMED_CARD_SECONDS} seconds</strong>. The final five
          seconds show a warning, and an unanswered card is automatically recorded as incorrect. The
          timer is timestamp-based, so switching tabs does not pause or restart it. After a reload,
          the current card starts again with a full {TIMED_CARD_SECONDS} seconds.
        </p>
        <p className="muted">Start a timed session from the Study page or a deck card.</p>
      </section>

      <section className="panel" aria-labelledby="data-title">
        <div className="panel-header">
          <h2 id="data-title">Data</h2>
          <span className="muted">
            {state.decks.length} decks · {state.cards.length} cards
          </span>
        </div>

        <div className="data-actions">
          <div className="data-action">
            <div>
              <h3>Export JSON</h3>
              <p className="muted">
                Downloads decks, flashcards, box numbers, review timestamps, settings and any
                unfinished session.
              </p>
            </div>
            <button type="button" className="button button-secondary" onClick={handleExport}>
              Export data
            </button>
          </div>

          <div className="data-action">
            <div>
              <h3>Import JSON</h3>
              <p className="muted">
                The whole file is validated first. An invalid file changes nothing.
              </p>
            </div>
            <label className="button button-secondary file-button">
              Choose file
              <input
                type="file"
                accept="application/json,.json"
                onChange={handleImportFile}
                className="visually-hidden"
              />
            </label>
          </div>
        </div>

        {importError ? (
          <p className="field-error" role="alert">
            {importError}
          </p>
        ) : null}
        {importSuccess ? (
          <p className="field-success" role="status">
            {importSuccess}
          </p>
        ) : null}

        <div className="data-danger">
          <div>
            <h3>Clear all data</h3>
            <p className="muted">
              Deletes every deck, flashcard, session and setting stored in this browser.
            </p>
          </div>
          <button
            type="button"
            className="button button-danger-ghost"
            onClick={() => setConfirmReset(true)}
          >
            Clear all data
          </button>
        </div>
      </section>

      {pendingImport ? (
        <ConfirmDialog
          title="Replace current data?"
          message={`Importing will replace your ${state.decks.length} decks and ${state.cards.length} flashcards with ${pendingImport.decks.length} decks and ${pendingImport.cards.length} flashcards from the file.`}
          confirmLabel="Import and replace"
          onCancel={() => setPendingImport(null)}
          onConfirm={() => {
            dispatch({ type: 'import-data', data: pendingImport });
            setImportSuccess(
              `Imported ${pendingImport.decks.length} decks and ${pendingImport.cards.length} flashcards.`,
            );
            setPendingImport(null);
          }}
        />
      ) : null}

      {confirmReset ? (
        <ConfirmDialog
          title="Clear all data?"
          message="Every deck, flashcard, study session and setting will be deleted from this browser. Export a backup first if you want to keep anything."
          confirmLabel="Clear everything"
          destructive
          onCancel={() => setConfirmReset(false)}
          onConfirm={() => {
            dispatch({ type: 'reset-data' });
            setConfirmReset(false);
          }}
        />
      ) : null}
    </div>
  );
}
