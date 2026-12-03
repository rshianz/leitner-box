# Leitner Box

A client-side flashcard and spaced-repetition application built with React and TypeScript. Decks, flashcards, Leitner box positions, review schedules, settings and unfinished study sessions are stored in the browser's `LocalStorage`; no backend or account is required.

This project was built for the Web Programming course assignment “Leitner Box” (جعبه لایتنر). The product specification is in [`PRD.md`](./PRD.md) and the development rules are in [`AGENTS.md`](./AGENTS.md).

## Features

### Decks and flashcards

- Create, open, rename and delete decks.
- Deck names are trimmed, non-empty and unique (case-insensitive).
- Each deck shows its total card count and the number of cards currently due.
- Deleting a deck asks for confirmation and also removes its flashcards and unfinished session.
- Create, view, edit and delete flashcards. Questions and answers must be non-empty.
- Editing a card's text never resets its box or review schedule.
- New cards start in Box 1 and are due immediately.

### Leitner scheduling

- Five boxes with default day intervals `1, 2, 4, 8, 16`.
- Correct answer: move one box forward (Box 5 stays in Box 5).
- Incorrect answer: return to Box 1.
- The next review date is calculated from the **destination** box.
- Settings can switch the interval unit to minutes for fast testing. Existing review dates are never rewritten by a unit change.
- A card is due when `nextReviewAt <= now`.

### Study sessions

- Start a normal or timed session for a deck. Only due cards are included, sorted by oldest review date first.
- No due cards: no session starts and the next review time is shown.
- Question → reveal answer → “I knew it” / “I didn’t know it”.
- Live position, correct count, incorrect count and progress.
- End a session early; unanswered cards are untouched.
- Sessions are persisted after every answer and resume after a page reload at the correct card with all recorded answers.
- Results include correct/incorrect counts, success rate, duration, box changes and (in timed mode) timed-out cards.

### Timed mode

- 15 seconds per card, starting when the card appears.
- Visible warning and warning styling in the final five seconds.
- Timeout records an incorrect answer automatically and advances.
- Timestamp-based calculations mean tab throttling cannot make the timer drift.
- Duplicate submissions are impossible: `recordAnswer` rejects an answer for a non-current or already-answered card.
- Reloading during a timed session restarts the current card's 15 seconds, as required.

### Cloze cards

- Text such as `The [[CPU]] uses [[RAM]].` generates one independent card per blank.
- Only the target blank is hidden in the question; the answer reveals the hidden text and the full sentence.
- Unclosed brackets, empty blanks, stray closing brackets and text without blanks are rejected.
- Editing the source text adds cards for new blanks and removes cards for deleted blanks while preserving the id, box and review date of unchanged cards.

### All cards, search and filters

- Search across questions and answers at the same time (case-insensitive for English).
- Filter by All / Due / Not due.
- Search and filter combine; both are derived from the original card list, never stored in place of it.

### JSON import and export

- Export a versioned JSON file with decks, cards, boxes, review timestamps, settings and session state.
- Import validates the entire file first: JSON syntax, app/version, deck and card structure, unique IDs, unique deck names, deck references, box numbers, timestamps and session references.
- Import is atomic: an invalid file changes nothing. A valid import replaces existing data after confirmation.

### Bonus features

- **Undo / Redo** in normal sessions only. Undo restores the card's box, review date and session statistics; redo reapplies it. A new answer clears redo history; history is in memory only and is cleared on reload or when the session ends.
- **Written test** per deck with automatic exact comparison (only leading/trailing whitespace ignored), a result summary and a review of every incorrect answer. It never changes Leitner scheduling.

## Technology

- React 18 + TypeScript (strict mode)
- Vite 5
- React Router 6
- Vitest for automated tests
- Plain CSS with design tokens and responsive layouts
- `LocalStorage` for persistence

## Prerequisites

- Node.js 20 or newer
- pnpm 10 (`npm install -g pnpm` or `corepack enable pnpm`)

## Getting started

```bash
pnpm install
pnpm dev
```

Open the printed local URL. The development server binds to `127.0.0.1`.

## Scripts

| Command | Purpose |
| --- | --- |
| `pnpm dev` | Start the Vite development server |
| `pnpm typecheck` | Run strict TypeScript checking |
| `pnpm test` | Run all Vitest tests once |
| `pnpm test:watch` | Run tests in watch mode |
| `pnpm build` | Type-check and build the production bundle |
| `pnpm preview` | Preview the production build |

## Project structure

```text
src/
├── app/App.tsx                  Routes
├── components/
│   ├── common/                  Modal, confirm dialog, notices, badges, empty state
│   └── layout/                  Application shell, navigation, icons
├── domain/
│   ├── models.ts                Typed data model and defaults
│   ├── leitner.ts               Pure box transitions and scheduling
│   ├── session.ts               Session creation, answers, results, card removal
│   ├── cloze.ts                 Cloze parsing, rendering and reconciliation
│   ├── writtenTest.ts           Written exam comparison and summary
│   └── *.test.ts                Domain tests
├── pages/                       Dashboard, decks, deck detail, all cards,
│                                study hub, study, results, written test, settings
├── state/store.tsx              Reducer, actions and automatic persistence
├── storage/
│   ├── validation.ts            Runtime validation for stored and imported data
│   ├── persistence.ts           LocalStorage load/save and corruption recovery
│   ├── transfer.ts              Versioned JSON export and atomic import
│   └── *.test.ts                Storage tests
├── styles/globals.css           Design tokens, layout and responsive styles
├── utils/                       ID, date and formatting helpers
└── main.tsx                     Application entry point
```

## Data and persistence

All application data is saved automatically to the LocalStorage key `leitner-box:data` in a versioned envelope:

```json
{
  "version": 1,
  "decks": [],
  "cards": [],
  "settings": {},
  "session": null,
  "lastSession": null
}
```

Runtime validation runs on every load. Recoverable records are kept with safe defaults and the user is warned; unrecoverable data is dropped rather than crashing the app. A value that is not valid JSON is backed up to `leitner-box:corrupt-backup` before the app starts empty. Imported files are validated separately in strict mode and are rejected as a whole if anything is wrong.

## Design decisions

- **Scheduling is framework-independent.** `src/domain/leitner.ts` and `src/domain/session.ts` are pure functions with no React imports and are tested directly.
- **Counts are derived.** Correct/incorrect totals, success rate and box changes come from the recorded answers, so stored session data cannot contradict itself.
- **Single answer guard.** `recordAnswer` only accepts the current card of an active session and rejects a card that already has an answer. Rapid clicks and timer races go through the same guard.
- **Stable cloze identity.** Each blank gets a key derived from its normalized text and occurrence, so unchanged blanks keep their cards and schedules when the source text is edited.
- **No extra UI library.** Native React state, CSS and small local components keep the dependency set to React, React Router and the build/test toolchain.

## Testing

```bash
pnpm test
pnpm typecheck
pnpm build
```

The test suite covers every row of the Leitner transition table, minute intervals, due ordering, cloze parsing/rendering/reconciliation, session creation, answer recording, duplicate prevention, completion, early ending, card removal, persistence recovery, invalid stored data, JSON export/import validation and written exam comparison.

## Report

The assignment report is at `docs/report/report.pdf` (Persian, maximum five pages). `docs/assignment-alignment.md` records the comparison between the original assignment and `PRD.md`.

## Scope

The application is entirely client-side. There is no authentication, no server database and no external API. Data lives only in the current browser profile, so exporting a JSON backup is the way to move it to another browser.

## License

This project was created for a university assignment and is not published under a specific license.
