You are writing Tidemark, a Devvit web application that will be executed on Reddit.com.

## Tech Stack

- **Frontend**: React 19, Tailwind CSS 4, Vite, custom CSS for the beach identity
- **Backend**: Node.js v24 serverless environment (Devvit), Hono
- **Shared engine**: Pure TypeScript in `src/shared/engine` (no I/O, no LLM, no fetch)
- **Tests**: Vitest

## Layout & Architecture

- `/src/server`: Backend. Access `redis`, `reddit`, and `context` via `@devvit/web/server`.
- `/src/client`: Frontend, runs in an iframe on reddit.com.
  - `game.html`: Expanded View.
  - `splash.html`: Inline View in the feed. Keep it light.
  - `preview.html`: Local-only preview; do not ship as a Devvit entrypoint.
- `/src/shared`: Code shared between client and server, including the puzzle engine.

## Frontend

- Instead of `window.location` or `window.assign`, use `navigateTo` from `@devvit/web/client`.
- Use `showToast` or `showForm` instead of `window.alert`.
- No inline script tags inside HTML files.
- Do not use Snoo or Reddit trademarks.
- Share-as-comment must be an explicit, separate button and must post as the user.
- The client must stay playable when the Devvit API is unavailable (local preview, offline).

## Global Rules

- This project is Devvit Web only. Do not use `@devvit/public-api` or Blocks.
- No HTTP fetch to external domains. No LLMs. Self-contained.
- Never write any employer name in the repository.
- Whenever you add a menu item, form, trigger, or scheduler task, register it in `devvit.json`.
- Prefer type aliases over interfaces, named exports over default exports, and avoid TypeScript casts.

Docs: https://developers.reddit.com/docs/llms.txt.
