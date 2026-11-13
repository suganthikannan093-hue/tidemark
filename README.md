# Tidemark

Tidemark is a daily sand-and-tide puzzle that lives inside a Reddit post. Each morning, a fresh beach appears. You get a shovel, a limited number of strokes, and a small chart of the shape the sea is meant to leave behind. Dig a channel or raise a dune, then call the tide. Water floods in from the southern sea through every connected low cell, and the wet sand has to match the day’s mark exactly.

It is built for redditors who like a short, shared daily puzzle — something you can learn in one sentence and talk about in the comments. The same UTC date always produces the same beach, so everyone is solving the same tide.

## How to play

1. Look at **Today’s mark**, the little chart at the top (or hold the chart over the beach itself).
2. Choose **Dig** to lower a dune into a channel, or **Raise** to build a dune back up. Rocks cannot be moved.
3. Each stroke costs one shovel. The day’s **par** is the fewest strokes that still work; you also have a small **budget** above par.
4. Press **Call the tide**. Water floods through connected channels from the sea at the bottom. It does not leak through corners, and it stops at dunes and rocks.
5. If the wet sand matches the mark, you have solved the tide. Three stars means you did it at or under par. You can **practice** as many times as you like.
6. **Commit today’s tide** once you are happy — only one official commit per day. That score is the one that counts.
7. **Share as a comment** is a separate, optional button. It posts your result card as you, and only when you press it.

Undo and Reset are always available while you are still editing. If a practice tide misses, let the sea recede, look at the spills (water that went too far) and the dry cells that should have been wet, and try another cut.

Difficulty rises through the week: Monday is a short first-tide on a small beach; Friday and the weekend use larger beaches and a tighter shovel budget.

## What comes with the beach

**Community Coastline.** Official solves will appear as stamps on a shared shore. Other players can leave a seashell on a stamp they like. Yesterday’s most-liked stamp becomes a rock in today’s beach, so the community literally changes tomorrow’s puzzle.

**Stencil Shed.** Players can design marks of their own (the shape only). A server-side solver rejects any mark the tide cannot paint, so every published community puzzle is solvable.

**Daily post.** A scheduler posts the new tide at midnight UTC, using a date seed, so the beach does not need a human to go live.

Those community pieces are scaffolded in this version. The puzzle engine, the playable beach, practice and official commits (saved locally for now, and on the server once the app is installed) are in place.

Tidemark is self-contained. It does not call the open web and it does not use a language model. The only data it keeps is a Reddit user id, a username, scores, streaks, coastline stamps, and puzzle shapes. No email, real name, or other personal information.

## Playing on Reddit

Install the app on a subreddit (a small public test community for judging). A moderator can also choose **Post today’s Tidemark** from the subreddit menu. Open the post, tap **Open the beach**, and play. The inline view in the feed is a light launch card; the full game opens from there.

## Develop and deploy

You need **Node.js 24.18.0 or later**. This project uses the Devvit Web React template (Vite, React 19, Hono, Tailwind 4, Devvit 0.15.3).

```bash
cd tidemark
npm install
npm test          # puzzle-engine unit tests (vitest)
npm run test:types
npm run lint
npm run build
```

To play on your own machine without Reddit (useful while the Devvit CLI is not logged in):

```bash
npm run preview:local
```

Then open [http://127.0.0.1:5173](http://127.0.0.1:5173). Add `?date=2026-11-16` to pick a UTC date, `?solve=1` to apply the optimal solution, or `?view=splash` to see the feed card.

### Devvit login and playtest (needs a browser)

The Devvit CLI has to sign in through a Reddit OAuth page. That step was **not** run in the first build, on purpose.

1. In a terminal at the project root, run `npm run login` (the same as `npx devvit login`).
2. A browser window opens to Reddit. Sign in as the app account, **u/CryptographerFew4094**, and authorise the Devvit CLI.
3. The CLI writes a token to `~/.devvit/token`. Do not commit that file.
4. Optionally set a test subreddit in `devvit.json` under `dev.subreddit`, or pass it when you playtest.
5. Run `npm run dev` (that is `devvit playtest`). This uploads a private playtest build, creates a development subreddit if needed, and prints a Reddit URL. Refresh that URL to see changes.
6. When a build is ready to sit on Reddit but not yet public, run `npm run deploy` (`devvit upload`). This does **not** publish the app.
7. `npm run launch` publishes the app for Reddit’s review. Do not run that until it is time to submit.

Judges will need a small **public** test subreddit with the uploaded app installed. Creating that subreddit and finishing the first playtest are the next browser-signed-in steps.

### Scripts

- `npm run dev` — playtest on Reddit
- `npm run build` — production client and server bundles
- `npm run deploy` — typecheck, lint, and upload
- `npm run launch` — upload and publish for review
- `npm test` — vitest unit tests
- `npm run preview:local` — local beach, no Devvit login

## Licence

Tidemark’s original work is [MIT](LICENSE). The project is scaffolded from Reddit’s Devvit React starter, which is BSD-3-Clause; see [NOTICE](NOTICE).
