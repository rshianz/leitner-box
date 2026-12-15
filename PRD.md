# PRD — Leitner Box

## 1. Product Overview

**Product name:** Leitner Box

**Type:** Client-side flashcard and spaced-repetition application.

**Technology:** React + TypeScript.

**Persistence:** Browser LocalStorage.

Leitner Box is a flashcard application based on the Leitner spaced-repetition system. Users organize flashcards into decks, study cards when they become due, and improve their retention by answering questions correctly or incorrectly.

The application must operate entirely in the browser without requiring a backend.

## 2. Product Goals

The application must allow users to:

1. Create and manage decks.
2. Create, edit, view, and delete flashcards.
3. Organize flashcards into five Leitner boxes.
4. Automatically calculate the next review time.
5. Study due flashcards in an organized session.
6. Resume an interrupted study session after reloading the page.
7. Study using an optional timed mode.
8. Search and filter all flashcards.
9. Import and export application data using JSON.
10. Create cloze flashcards with multiple blanks.
11. View study results and progress.
12. Use the application comfortably on desktop and mobile.

## 3. Technology and Architecture

### Required

- React for the user interface.
- TypeScript for data structures, business logic, and application code.
- LocalStorage for persistence.
- No backend or server-side database.
- Strict TypeScript without `any`, `@ts-ignore`, `@ts-expect-error`, or type assertions (`as`) in application code.

### Recommended

- Vite for development and production builds.
- pnpm for dependency management.
- React Router for navigation, if needed.
- Native React state for forms and local component state.
- CSS variables for consistent design tokens.

Additional libraries should be introduced only when necessary. Their purpose must be documented in the final report.

### Architecture Requirements

Separate the application into these logical areas:

1. **Models:** TypeScript types and interfaces.
2. **Leitner logic:** Card scheduling and box transitions.
3. **Persistence:** LocalStorage reading, writing, and validation.
4. **Study sessions:** Session creation, progress, and recovery.
5. **UI:** React pages and reusable components.

The Leitner algorithm must be testable independently of React components.

## 4. Data Model

The application has two primary entities: Deck and Flashcard.

All application data, study progress, unfinished sessions, and settings must be represented using TypeScript types or interfaces.

### 4.1 Deck

A deck must contain:

- A unique ID.
- A name.
- Its associated flashcards.

A deck may contain multiple flashcards.

Deck names must not be empty or duplicated.

### 4.2 Flashcard

A normal flashcard must contain:

- A unique ID.
- A question.
- An answer.
- Its deck ID.
- A box number from 1 to 5.
- Its next review time.

A newly created flashcard must:

- Start in Box 1.
- Be available for review immediately.
- Have an initial review time that makes it due immediately.

### 4.3 Study Session

A study session must preserve enough information to resume an interrupted session.

It must include:

- A unique session ID.
- The associated deck ID.
- The session's card sequence.
- The current card position.
- Recorded answers.
- Correct and incorrect answer counts.
- Session start information.
- Session mode.
- Any additional information needed to restore the session safely.

Only one unfinished study session may exist at a time.

### 4.4 Settings

Settings must include the review intervals and the interval unit.

Default intervals:

| Box | Review interval |
|---|---:|
| 1 | 1 day |
| 2 | 2 days |
| 3 | 4 days |
| 4 | 8 days |
| 5 | 16 days |

The user must be able to switch the interval unit from days to minutes for testing.

## 5. Core Feature Requirements

### 5.1 Deck Management

Users must be able to:

- Create a deck.
- View all decks.
- Edit a deck name.
- Delete a deck.
- Open a deck and view its flashcards.

Validation:

- A deck name cannot be empty.
- A deck name cannot duplicate another deck name.

The deck list must display:

- Deck name.
- Total number of flashcards.
- Number of flashcards currently due for review.

Deleting a deck must:

1. Ask the user for confirmation.
2. Delete its flashcards.
3. Delete its unfinished study session, if applicable.
4. Keep the remaining application data consistent.

### 5.2 Flashcard Management

Within each deck, users must be able to:

- Create flashcards.
- View flashcards.
- Edit flashcards.
- Delete flashcards.

Validation:

- Questions cannot be empty.
- Answers cannot be empty.

When a flashcard is created, it starts in Box 1 and is immediately available for review.

Editing a normal flashcard must not accidentally reset its box or review schedule.

Deleting a flashcard must also remove it from any unfinished session where appropriate, without corrupting session state.

### 5.3 LocalStorage Persistence

All application information must be saved automatically in LocalStorage.

This includes:

- Decks.
- Flashcards.
- Box assignments.
- Next review times.
- Settings.
- Unfinished study sessions.
- Session progress.

After closing and reopening or reloading the page, the application must restore its previous state.

The application must handle:

- Empty LocalStorage.
- Missing storage entries.
- Invalid JSON.
- Incomplete objects.
- Invalid box numbers.
- Invalid timestamps.
- Incompatible stored data.

Invalid persisted data must not crash the application.

Use runtime validation before trusting stored data. If recovery is needed, preserve recoverable data where possible and inform the user rather than silently pretending the data is valid.

### 5.4 Leitner Scheduling Logic

Implement the scheduling algorithm independently from React components.

There are exactly five boxes.

A correct answer moves a card to the next box.

An incorrect answer moves a card back to Box 1.

A correct answer on a Box 5 card keeps it in Box 5.

The next review time must be calculated using the interval of the card's new box.

The algorithm must follow this exact table:

| Current box | Answer | New box | Next review interval |
|---|---|---|---|
| 1 | Correct | 2 | 2 days |
| 1 | Incorrect | 1 | 1 day |
| 2 | Correct | 3 | 4 days |
| 2 | Incorrect | 1 | 1 day |
| 3 | Correct | 4 | 8 days |
| 3 | Incorrect | 1 | 1 day |
| 4 | Correct | 5 | 16 days |
| 4 | Incorrect | 1 | 1 day |
| 5 | Correct | 5 | 16 days |
| 5 | Incorrect | 1 | 1 day |

The interval unit may be changed to minutes in settings for testing.

The algorithm must use the current time and the configured interval. Do not hardcode the intervals in multiple places.

A card is due when its next review time is earlier than or equal to the current time.

Write tests for every row of the transition table.

## 6. Study Sessions

### 6.1 Starting a Session

Users must be able to start a study session for a selected deck.

Only due cards from that deck are included.

Cards must be sorted by their next review time, with the oldest due card first.

If there are no due cards:

- Do not start an empty session.
- Display a clear message.
- Show the next upcoming review time.

### 6.2 Reviewing a Card

The study flow must be:

1. Display the question.
2. Let the user think about the answer.
3. Reveal the answer when requested.
4. Display two choices:
   - I knew it.
   - I didn't know it.
5. Record the user's answer.
6. Update the card's box and next review time.
7. Display the next card.

The user must not be able to submit an answer before revealing the answer.

During the session, display:

- Current card position.
- Total number of cards.
- Correct answers.
- Incorrect answers.
- Progress.

After each answer, save the updated session and flashcard state.

### 6.3 Ending a Session Early

The user must be able to end a session early.

Ending a session must not modify cards that have not yet been answered.

The application must preserve already recorded answers and card scheduling changes.

### 6.4 Session Recovery

If the page is reloaded during a study session:

- Restore the unfinished session.
- Restore its current card position.
- Preserve recorded answers.
- Do not repeat previously recorded answers.
- Continue from the correct next card.

Only one unfinished session is allowed at any time.

### 6.5 Session Results

When a session ends, display:

- Total answered cards.
- Correct answers.
- Incorrect answers.
- Success percentage.
- Session duration.
- Number of cards whose box changed.

In timed mode, also display the number of cards that timed out.

## 7. Timed Study Mode

The application must provide an optional timed mode.

Each card has a maximum of **15 seconds** for the user to review and answer.

Requirements:

1. The timer starts when the question is displayed.
2. The timer continues until an answer is recorded.
3. The final five seconds must have a visible warning.
4. If time runs out, record the answer as incorrect.
5. Move to the next card automatically.
6. Prevent duplicate answers.
7. Prevent race conditions between timeout and user interaction.
8. Clean up timer-related effects when changing cards or leaving the session.

The timer must remain correct when the browser tab loses focus.

Use timestamp-based calculations rather than assuming that a fixed number of timer ticks always equals elapsed time.

After a page reload during a timed session, the current card's timer starts again from 15 seconds, as required by the assignment.

## 8. Search and Filtering

Create an All Flashcards page.

### Search

Search simultaneously across:

- Flashcard questions.
- Flashcard answers.

English search must be case-insensitive.

### Filters

Provide three review-status options:

- Due.
- Not due.
- All.

Search and filters must work together.

Changing or clearing a filter must never modify or replace the original flashcard data.

## 9. JSON Import and Export

Users must be able to export their decks and flashcards to JSON.

The exported data must contain the information necessary to restore the application, including:

- Decks.
- Flashcards.
- IDs.
- Box numbers.
- Next review times.
- Relevant settings.

Users must also be able to import a JSON file.

### Import Validation

Before importing:

- Parse the JSON.
- Validate its structure.
- Validate required fields.
- Validate IDs and relationships.
- Validate box numbers.
- Validate timestamps.
- Reject malformed or incomplete data.

An invalid import must not modify existing application data.

Import must be atomic: either the complete validated import succeeds, or nothing changes.

Importing a valid file replaces the current application data. If decks or flashcards already exist, ask for confirmation first; cancelling the confirmation must leave the existing data unchanged.

Provide clear feedback for success and failure. (See also the assignment: a malformed JSON file or a file with an invalid structure must be rejected without changing existing data.)

## 10. Cloze Flashcards

This is a mandatory feature of the assignment.

Users must be able to create a cloze card from text containing one or more blank expressions.

The syntax is:

`[[hidden text]]`

Example:

`The capital of Iran is [[Tehran]].`

Each expression enclosed in `[[` and `]]` represents one blank.

### Requirements

- Every blank creates a separate flashcard.
- Each generated card has its own unique ID.
- Each generated card has its own box number and next review time.
- The relevant blank is hidden when showing the question.
- The hidden answer is revealed when the user requests it.
- Multiple blanks in one input must generate multiple cards.
- Reject text without valid blanks.
- Reject unclosed or malformed blank expressions.

### Editing Existing Cloze Text

When the source text is edited:

- Create cards for newly added blanks.
- Remove cards for deleted blanks.
- Preserve the box and review schedule of unchanged generated cards.
- Do not reset the progress of unchanged cards.
- Keep IDs stable for unchanged generated cards where possible.

Each generated flashcard must be managed as an independent flashcard after creation.

## 11. Optional Bonus Features

Implement these after all mandatory requirements have been completed and tested.

### 11.1 Undo / Redo

Available only in normal, non-timed study sessions.

Undo must restore:

- The previous card state.
- Its box assignment.
- Its next review time.
- Session answer counts.
- Session progress.

Redo must reapply the undone answer.

If a new answer is submitted after Undo, clear the previous Redo history.

Undo/Redo must be disabled in timed mode.

Clear the history when a session ends or the page is reloaded.

### 11.2 Written Exam Mode

Allow the user to start a written exam for a selected deck.

Requirements:

1. Display the question without revealing the answer.
2. Let the user type an answer.
3. Display the correct answer.
4. Compare the user's answer with the correct answer.
5. Show whether the response is correct or incorrect.
6. At the end, display the number of correct and incorrect answers.
7. For every incorrect answer, show:
   - The question.
   - The user's answer.
   - The correct answer.

Comparison ignores only leading and trailing whitespace in the user's answer. Every other character must match the correct answer exactly.

The written exam is an independent practice session.

It must not change card box assignments or next review times.

## 12. User Interface Requirements

The visual design is flexible, but the application must be responsive and usable.

### Main Sections

The application must provide these pages and navigation between them:

- **Decks:** list all decks with total card count and due card count; create, rename and delete decks; open a deck's flashcards.
- **Flashcards:** within a deck, create, view, edit and delete normal and cloze flashcards; start study sessions and written tests for the deck.
- **All cards:** search and filter every flashcard in one place.
- **Study sessions:** show the unfinished session (if any) with Resume and End actions, list decks with total and due counts, start normal or timed sessions, and show the next review time when no card is due. (Required by the assignment as a separate page.)
- **Settings:** interval unit, timed-mode information, JSON export/import and clearing local data.

An overview Dashboard page is allowed as an addition, but it does not replace any of the required pages.

The user must be able to navigate between the relevant sections without losing persisted data or unfinished session progress.

### Design Guidelines

- Use a consistent color palette.
- Define reusable CSS variables.
- Use consistent spacing and typography.
- Keep the study screen focused on the flashcard.
- Make important actions visually clear.
- Use readable text and sufficient contrast.
- Provide useful empty states, error states and loading states.
- Because all data is local and operations are synchronous, a loading state is only needed when an operation can actually take noticeable time. Do not add a fake spinner.
- Provide validation and error messages.
- Support desktop and mobile layouts.
- Respect `prefers-reduced-motion`.

Animations are optional. If used, they must not delay revealing an answer or submitting a response.

### Accessibility

- Use semantic HTML.
- Use accessible form labels.
- Ensure buttons are keyboard accessible.
- Provide visible focus states.
- Do not rely only on color to communicate correctness or errors.

## 13. Testing Requirements

The following cases must be tested before delivery.

### Deck and Flashcard Management

- Create a deck.
- Reject an empty deck name.
- Reject a duplicate deck name.
- Edit a deck.
- Delete a deck after confirmation.
- Create a flashcard.
- Reject an empty question.
- Reject an empty answer.
- Edit a flashcard without resetting its schedule.
- Delete a flashcard.

### Leitner Algorithm

Test every row of the five-box transition table.

Also verify:

- New cards start in Box 1.
- New cards are immediately due.
- Review intervals use the new box.
- Minute-based intervals work correctly.
- A card in Box 5 remains there after a correct answer.

### Persistence

- Reload the application and verify that data remains.
- Reload during an unfinished session.
- Restore the correct session position.
- Restore recorded answers.
- Test invalid JSON in LocalStorage.
- Test incomplete stored objects.
- Test invalid box numbers.

### Timed Mode

- Verify the 15-second timer.
- Verify the final-five-second warning.
- Verify automatic incorrect answers.
- Verify duplicate submissions are prevented.
- Verify rapid clicks do not create multiple answers.
- Verify the timer is cleaned up when the card changes.
- Reload during a timed session and verify the current timer restarts at 15 seconds.

### Search and Filtering

- Search by question.
- Search by answer.
- Verify case-insensitive English search.
- Combine search with each review-status filter.
- Clear search and filters.

### Import and Export

- Export valid data.
- Import valid data.
- Reject malformed JSON.
- Reject missing required fields.
- Reject invalid box numbers.
- Verify invalid imports do not change existing data.

### Cloze Cards

- Create one blank.
- Create multiple blanks.
- Reveal the correct blank answer.
- Reject malformed blank expressions.
- Edit source text and verify unchanged cards retain their schedules.
- Verify added and removed blanks are handled correctly.

### Bonus Features

If Undo/Redo is implemented, test state restoration and redo invalidation.

If written exam mode is implemented, verify that it never changes Leitner scheduling.

### Final Checks

- Run TypeScript type checking.
- Run automated tests.
- Run the production build.
- Open the application at desktop width.
- Open the application at mobile width.
- Verify that no major interaction is broken.

## 14. Delivery Requirements

The repository must contain:

- `AGENTS.md`
- `PRD.md`
- `README.md`
- `.gitignore`
- `package.json`
- Package manager lockfile
- Application source code
- Automated tests

The project must be committed to a Git repository.

The following must be excluded from Git:

- `node_modules/`
- `dist/`
- Build output.
- Logs.
- Local environment files such as `.env.local`.

Source code and shared configuration must be committed.

Commit messages must describe the actual work performed.

### PDF Report

Prepare a PDF report of no more than five pages, written in Persian.

It must explain:

1. The data structures and why they were selected.
2. The separation of Leitner scheduling logic from the React UI.
3. Important implementation decisions.
4. The main requests made to the agent and the actual workflow of using the AI coding agent.
5. Two or three real mistakes made by the agent and how they were corrected, if applicable.
6. The purpose of every added dependency beyond the build and test toolchain.

Do not invent mistakes or describe unperformed tests.

## 15. Definition of Done

The project is complete only when:

- Every mandatory requirement is implemented.
- All five Leitner boxes behave according to the transition table.
- Decks and flashcards can be managed.
- Data persists correctly in LocalStorage.
- Study sessions can be resumed after reload.
- Timed mode works correctly.
- Search and filters work together.
- JSON import and export are validated.
- Cloze flashcards work correctly.
- The application is responsive.
- TypeScript type checking succeeds.
- The production build succeeds.
- The required Git repository contents are present.
- The PDF report is prepared and within the page limit.

Bonus features must be clearly distinguished from mandatory requirements.

The original assignment text takes priority over this PRD. Where the assignment is stricter (for example writing the report in Persian or avoiding all type assertions), follow the assignment. This PRD was updated after the initial assignment comparison to record the Study sessions page, the Persian report, the written-test whitespace rule, import confirmation and the stricter type rules.
