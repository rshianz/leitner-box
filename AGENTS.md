# AGENTS.md

## 1. Project Context

This repository contains **Leitner Box**, a browser-based flashcard application developed for a university programming assignment.

The product requirements are defined in `PRD.md`. Read that file completely before making implementation decisions.

Your responsibility is to implement, test, document, and verify the application according to the requirements.

The original assignment requirements take priority over personal preferences, shortcuts, and optional enhancements.

## 2. Mandatory Technology Constraints

- Use **React** for the user interface.
- Use **TypeScript** for application code and data models.
- The application must be entirely client-side.
- Do not introduce a backend, database server, authentication service, or external API dependency.
- Use browser `LocalStorage` for persistent application data.
- Vite is the recommended development and build tool.
- pnpm is the recommended package manager.
- React Router may be used if multiple routes make the application clearer.
- Use additional dependencies only when they provide a clear benefit.

Do not replace React or TypeScript with another framework or language.

## 3. Development Rules

### TypeScript

- Define application data structures using `type` or `interface`.
- Avoid `any`.
- Do not use unjustified `@ts-ignore` or `@ts-expect-error`.
- Do not use type assertions to hide invalid data.
- Validate external and persisted data at runtime.
- Prefer explicit, understandable types over complicated generic abstractions.
- Keep the TypeScript compiler in strict mode.

### Architecture

- Keep Leitner scheduling logic independent of React components.
- Separate data models, persistence, business logic, and UI.
- Keep components focused and reasonably small.
- Avoid duplicated logic.
- Keep state close to the components that own it, unless shared state is genuinely needed.
- Do not store filtered search results as the original source of truth.
- Do not mix UI rendering with scheduling calculations.

### Code Quality

- Write readable code with meaningful names.
- Avoid unnecessary abstractions and premature optimization.
- Do not add dependencies without a clear reason.
- Handle empty states, invalid inputs, and unexpected persisted data.
- Do not leave placeholder functionality, fake statistics, or unfinished buttons.
- Do not claim a feature works unless it has been implemented and tested.

## 4. Required Workflow

Work in the following order:

1. Inspect the repository and existing files.
2. Read `PRD.md` and this file.
3. Identify the implementation phases and dependencies.
4. Implement the mandatory requirements first.
5. Test each feature before moving to the next.
6. Implement bonus features after mandatory requirements are complete.
7. Run the full validation checklist.
8. Prepare the README and final PDF report.
9. Review the Git history and final repository contents.

Do not rewrite or replace `PRD.md` or `AGENTS.md` without the user's explicit permission. You may suggest corrections or identify ambiguities.

Do not skip requirements silently. If a requirement cannot be implemented, explain why and identify it in the final report.

## 5. Git Rules

- Use meaningful, task-specific commit messages.
- Make commits that represent logical implementation steps.
- Do not use vague messages such as `update`, `final`, or `changes`.
- Do not commit generated build output, dependencies, logs, or local environment files.
- Keep source code, shared project configuration, `package.json`, and the package lockfile in Git.
- Never commit secrets or personal environment configuration.
- Do not rewrite Git history or force-push unless the user explicitly requests it.

Examples of acceptable commit messages:

- `docs: add project requirements and agent instructions`
- `feat: implement deck management`
- `feat: add Leitner scheduling logic`
- `feat: implement persistent study sessions`
- `test: cover flashcard scheduling behavior`
- `docs: add setup instructions and project report`

## 6. Testing and Verification

At minimum, verify:

- TypeScript type checking succeeds.
- Production build succeeds.
- There are no unexplained TypeScript errors.
- No unjustified `any` or `@ts-ignore` exists.
- Leitner scheduling follows the exact required transition table.
- LocalStorage survives page reloads.
- Invalid stored data does not crash the application.
- Invalid JSON imports do not modify existing data.
- Search and filters work together.
- Study sessions resume correctly after reload.
- Timed sessions cannot register duplicate answers.
- The interface works at desktop and mobile widths.

Use automated tests for business logic wherever practical. Do not rely only on manually clicking through the interface.

## 7. Final Delivery

The repository must include:

- `AGENTS.md`
- `PRD.md`
- `README.md`
- Application source code
- `package.json`
- The package manager lockfile
- `.gitignore`
- Automated tests
- A PDF report of no more than five pages

The PDF report must accurately explain:

- Data structures and why they were chosen.
- Separation of Leitner logic from the user interface.
- Important implementation decisions.
- The actual use of the coding agent.
- Two or three real agent mistakes and how they were corrected, if applicable.

Never invent agent mistakes or claim tests were run when they were not.

The student is responsible for understanding, reviewing, and verifying all submitted code. Provide clear explanations of important implementation decisions when asked.
