# Assignment ↔ PRD alignment

This note records the comparison between the original assignment text (`practice_original.md` / the assignment PDF) and `PRD.md`, made before implementation. `PRD.md` was later updated with the user's permission so the assignment requirements below are now part of the PRD.

## Summary

No requirement in the assignment contradicts `PRD.md`, and the PRD is a superset of the assignment for every graded item. The differences below are additions or clarifications, not silent specification changes. Where the assignment is stricter, the stricter rule was followed.

## Gaps and clarifications found

| # | Assignment requirement | PRD status | Resolution |
|---|---|---|---|
| 1 | The app must have a **Study Sessions** page (جلسات مطالعه) in the navigation, alongside Decks, Flashcards, All cards and Settings. | PRD §12 lists “Study sessions” only as a navigation target and §6 defines session behaviour, but it does not describe a sessions page. | Added `src/pages/StudyHubPage.tsx` (`/study`): resume an unfinished session, start normal/timed sessions, see due counts and the next review time. |
| 2 | A deck list entry shows the total number of cards and how many are due. | PRD §5.1 requires this. | Implemented on the Decks page, dashboard and study hub. |
| 3 | The report must be **at most five pages**, in Persian, and explain data structures, the separation of Leitner logic, the main agent requests and two or three real agent mistakes. | PRD §14 requires a five-page report and lists similar content but does not state the language. The master prompt requires Persian. | Report produced in Persian at `docs/report/report.pdf`, five pages or fewer, with the required sections and real mistakes. |
| 4 | The grading rubric penalises any unjustified `as`, `any` or `@ts-ignore`. | PRD §3/AGENTS prohibit hiding invalid data with assertions and require no `any`/`@ts-ignore`; they do not forbid every `as`. | Followed the stricter assignment rule: no `any`, no `@ts-ignore`, no `@ts-expect-error` and no type assertions in application code. |
| 5 | Cloze cards are part of the **mandatory** 1500-point section (150 points). | PRD §10 marks cloze as mandatory. The master prompt labels it a bonus feature. | Implemented as mandatory, following the assignment and PRD. |
| 6 | The UI must show empty, error and loading states. | PRD §12 mentions empty/error/validation states and “loading feedback where appropriate”. | Empty, error, success and recovery states are implemented. The app is synchronous and local, so there is no genuine loading state; no fake spinner was added. |
| 7 | The assignment’s development guide asks the student/agent to name the points where reading persisted data can break, then test corrupt data. | PRD §5.3 requires runtime validation and recovery. | Validation is centralised in `src/storage/validation.ts`; corrupt and partial LocalStorage is covered in tests and was manually tested (warning + backup). |
| 8 | A written test must ignore only leading/trailing whitespace in comparison. | PRD §11.2 requires comparison but does not specify the rule. | Implemented exact comparison after `trim()`; no fuzzy matching. Documented in the UI and report. |
| 9 | The assignment requires JSON import rejection to leave existing data untouched. | PRD §9 requires atomic import. | `importData` validates the complete payload in strict mode before the reducer replaces anything; the UI asks for confirmation before replacement. |
| 10 | The assignment requires the unresolved session to keep only one unfinished session at a time. | PRD §6.4 requires the same. | Starting a session is refused while another is unfinished; deleting the deck/session clears it. |

## Requirements already covered by the PRD

- Deck/flashcard CRUD with non-empty and duplicate-name validation.
- Confirmation before deleting a deck, including its cards and unfinished session.
- Five-box Leitner algorithm with exact transition table and destination-box intervals.
- Minute-based testing mode.
- Due definition (`nextReviewAt <= now`) and oldest-first ordering.
- Question → reveal → two answer choices; no answering before reveal.
- Session statistics, results, early ending, reload recovery and no duplicate sessions.
- Timed mode: 15 seconds, five-second warning, automatic incorrect answer, no duplicate answers, tab-visibility correctness, reload restarts the current timer.
- All-cards page with combined search and All/Due/Not-due filters, derived not stored.
- Validated JSON export/import.
- Cloze creation, multiple blanks, stable IDs and schedule preservation on edit.
- Undo/Redo (normal mode only, cleared on reload/end, redo invalidated by a new answer).
- Written test with results and no scheduling changes.
- Responsive UI, semantic HTML, keyboard access, focus states and reduced-motion support.
- LocalStorage persistence for decks, cards, settings and unfinished sessions.

## Assumptions recorded

- The PRD’s “dashboard” (from the master prompt) is an addition; the assignment only requires the five sections. Keeping the dashboard is compatible and all of its numbers come from real data.
- “Fast testing” minutes mode changes only the unit used for future scheduling, matching the PRD’s “preserve existing timestamps unless rescheduled” rule.
- Undo/Redo history is intentionally not persisted, as required by both the assignment and the PRD.

## PRD update after the assignment-first review

With the user's explicit permission, `PRD.md` was updated (not replaced) so the assignment requirements that were missing or only implicit are now written in the PRD:

1. **Study sessions page (§12):** the PRD now describes the required pages and the Study sessions page in detail (resume/end an unfinished session, deck list with total and due counts, normal/timed start, next review time when nothing is due). An overview Dashboard remains an allowed addition.
2. **Persian report (§14):** the report must be no more than five pages and written in Persian. The report contents now also mention the main requests to the agent and the purpose of every added dependency.
3. **Stricter type rule (§3):** application code must not use `any`, `@ts-ignore`, `@ts-expect-error` or type assertions (`as`).
4. **Written test comparison (§11.2):** comparison ignores only leading and trailing whitespace; all other characters must match exactly.
5. **JSON import confirmation (§9):** importing a valid file replaces existing data after confirmation, and cancelling leaves data unchanged.
6. **UI states (§12):** empty, error and loading states are required; because the app is local and synchronous, a loading state is only needed when an operation can actually take time, and no fake spinner is added.

The original assignment text still takes priority over the PRD where they differ.
