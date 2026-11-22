# Tidemark

Tidemark is a daily sand-and-tide puzzle that lives inside a Reddit post. Each morning, a fresh beach appears. You get a shovel, a limited number of strokes, and a small chart of the shape the sea is meant to leave behind. Dig a channel or raise a dune, then call the tide. Water floods in from the southern sea through every connected low cell, and the wet sand has to match the day’s mark exactly.

It is built for redditors who like a short, shared daily puzzle — something you can learn in one sentence and talk about in the comments. The same UTC date always produces the same beach, so everyone is solving the same tide.

## How to play

1. Look at **Today’s mark**, the little chart at the top. **Hold chart** traces it over the beach.
2. Choose **Dig** to lower a dune into a channel, or **Raise** to build a dune back up. Rocks cannot be moved.
3. Each stroke costs one shovel. The day’s **par** is the fewest strokes that work; the shovel **budget** is a little above par.
4. Press **Call the tide**. Water floods up from the sea at the bottom through every connected low cell. It does not leak through corners, and it stops at dunes and rocks.
5. If the wet sand matches the mark, the sea has drawn it. Your **first matching tide of the day is your official result**: shovels used, stars, and which tide it was (first tide, second tide…). Three stars means at or under par.
6. If the tide misses, the beach shows the cells that flooded past the mark and the ones still dry. **Let the sea recede**, adjust, and call it again. Every call counts toward your tide number.
7. The result sheet shows how everyone dug today (a shovel-count histogram with your bar highlighted), your streak, and two next steps: **Share as a comment** and **Walk the coastline**.

After your official tide you can keep playing for fun; practice runs never change the record. Older Tidemark posts stay playable as archive puzzles, but only today’s post records results.

Difficulty rises through the week: Monday is a small beach; Friday and the weekend are larger with a tighter shovel budget.

## The community layer

**Community Coastline.** Every official tide leaves a stamp on today’s shore: a small copy of the beach showing exactly where that player dug and raised. Everyone draws the same mark, so the stamps show how differently people got there. Each player has **three seashells a day** to leave on other people’s stamps.

**Heritage rock.** At midnight UTC the most-shelled stamp of the day leaves a rock on tomorrow’s beach, at the cell of that player’s final stroke. The rock is ringed in gold and credited (“left by u/name’s stamp yesterday”), so the community literally shapes the next puzzle. The generator re-certifies the new beach, so it is always solvable.

**Share as a comment.** A separate button posts your result to the post’s comments as you, only when you press it, and once per day. The server writes the comment from your recorded result (stars, shovels vs par, tide number, streak, and the day’s mark as a small grid), so it never spoils anyone’s strokes and cannot be edited into something else.

**Daily post.** A scheduler posts the new tide at 00:00 UTC. The day’s puzzle is generated from the date (plus any heritage rock) once and frozen in Redis, so everyone plays exactly the same beach. The solution never leaves the server, and the server replays and checks every submitted stroke before recording a result.

**Coming next (milestone D):** the Stencil Shed, where players draw marks of their own and a server-side solver accepts only solvable ones.

Tidemark is self-contained. It does not call the open web and it does not use a language model. It stores Reddit user ids, usernames, scores, streaks, strokes, shells, and puzzle shapes; no email, real name, or other personal information. Stamps are keyed by a one-way hash, so user ids are never sent to other players.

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

Then open [http://127.0.0.1:5173](http://127.0.0.1:5173). The local preview runs the same game service in the browser with an in-memory store. Add `?date=2026-11-16` to pick a UTC date, `?solve=1` to apply the optimal solution, `?community=1` to add sample players to the coastline, `?heritage=1` to also seed yesterday (so a heritage rock appears), `?fresh=1` to forget local progress, `?sheet=coast` to open the coastline, `?hints=1` to show the first-play tips, or `?view=splash` to see the feed card. Sample players exist only in the preview.

### Devvit login and playtest (needs a browser)

The Devvit CLI has to sign in through a Reddit OAuth page. That step was **not** run in the first build, on purpose.

1. In a terminal at the project root, run `npm run login` (the same as `npx devvit login`).
2. A browser window opens to Reddit. Sign in as the app account, **u/CryptographerFew4094**, and authorise the Devvit CLI.
3. The CLI writes a token to `~/.devvit/token`. Do not commit that file.
4. Optionally set a test subreddit in `devvit.json` under `dev.subreddit`, or pass it when you playtest.
5. Run `npm run dev` (that is `devvit playtest`). This uploads a private playtest build, creates a development subreddit if needed, and prints a Reddit URL. Refresh that URL to see changes. The registered app slug is `tidemark231` (the slug `tidemark` was already taken); the private playtest subreddit is r/tidemark231_dev.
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
