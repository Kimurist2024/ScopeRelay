# Contributing to ScopeRelay

A useful fix can be as small as one meeting note the parser gets wrong. Use fictional customer names and remove private data from logs and screenshots. Please write code, interface text and documentation in English.

## Get a local copy running

Fork and clone the project. Use Node.js 24.14 or later. For an isolated development database on macOS or Linux, run

```sh
npm ci
DATA_DIR=data/dev npm run dev
```

Open [the inbox](http://127.0.0.1:4173). On other platforms, set `DATA_DIR` in your shell and run `npm run dev`. For a new database without examples, also set `SEED_DEMO=0`.

## Find the right file

| Change | Start here | Check with |
| --- | --- | --- |
| Recognize a note label or deadline | `shared/noteFields.ts`, `shared/noteValues.ts` | `node --test tests/intake.test.ts` |
| Improve related decisions | `shared/similarity.ts` | `node --test tests/similarity.test.ts` |
| Adjust the inbox or sort order | `src/Inbox.tsx`, `src/filters.ts` | `node --test tests/filters.test.ts` |
| Change a review step | `server/workflow.ts`, `shared/model.ts` | `node --test tests/store.test.ts` |
| Adjust the team message | `shared/brief.ts` | `node --test tests/brief.test.ts` |
| Change HTTP behavior | `server/routes.ts`, `server/http.ts`, `src/api.ts` | `node --test tests/routes.test.ts tests/api.test.ts` |

## Make a focused change

1. Reproduce the issue. For example, if a label is missed, add the smallest input that demonstrates it in `tests/intake.test.ts`.
2. Run the focused test. Make the change near the existing rule and run the test again.
3. Keep conditionals shallow with early returns. Put parsing, persistence and UI work in their respective modules. Keep files focused on a single task.
4. For UI changes, check a narrow screen and a desktop. Open a request, ask a question, record an answer and confirm that **Copy reply** excludes internal notes.
5. Run `npm run check`. It checks formatting, runs tests, checks types and builds the app. Use `npm run format` to apply formatting.

Tests use disposable databases and mock external services. You can run them without a GitHub token or Ollama.

## Open a pull request

Explain who benefits, how the behavior changed and how you tested it. Include the reproduction when fixing a bug. Screenshots help for visual changes. Leave generated assets, databases and unrelated edits out of your diff.

For [HTTP changes](docs/api.md), test a successful response and an error path. Avoid disclosing internal exceptions or private notes in errors. Keep customer replies separate from team messages.
