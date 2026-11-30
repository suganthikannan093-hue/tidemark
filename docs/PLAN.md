# Tidemark milestone plan

Contest: Reddit's Game of the Day Hackathon. Submissions close Tue 8 Dec 2026, 6:00 PM PT
(Wed 9 Dec 2026, 7:30 AM IST). Judging: Delightful UX, Polish, Reddit-y, Daily Content (equal).

Submission needs: app listing link (developers.reddit.com/apps/tidemark231, created by `devvit upload`),
a demo post in a public test subreddit with fewer than 200 members, a detailed README, a text
description, an optional video under one minute, an optional public repo, and an optional feedback
survey. The organisers ask that the app is uploaded and playtested, **not published**. The test
subreddit may be public, or have the [devvit-dev-bot](https://developers.reddit.com/apps/devvit-dev-bot)
installed so admins can join automatically.

Nothing is published, posted, or submitted without Suganthi's confirmation.

| Milestone | Target (IST) | Scope | Needs |
| --- | --- | --- | --- |
| A, done | 14–15 Nov | Devvit Web scaffold, pure puzzle engine with tests, playable local beach | — |
| B, done | 23 Nov | Server-driven daily loop (seeded puzzle frozen in Redis, archive posts), first matching tide becomes the official result, community stats, share-as-comment built on the server, Community Coastline in Redis with seashells and a heritage rock carried into tomorrow, polished result sheet and coastline view, offline/local preview, service tests | — |
| C, done | 24–28 Nov | First `devvit playtest` on a private dev subreddit; first-play onboarding hints; streak and flair polish; mobile and dark-mode CSS; `ensureDailyPost` made idempotent under overlapping scheduler/install/menu calls | Devvit CLI login as u/CryptographerFew4094 |
| D, done | 29 Nov–2 Dec | Stencil Shed: players draw a mark, the server solver accepts only solvable ones, a moderator queue (take down / restore, plus a Review menu item), Saturday community tide from the week's top stencil, Sunday spring-tide special | C |
| E | 3–5 Dec | Launch-quality pass: accessibility, performance, copy, README, Devpost text draft, a video under one minute | Suganthi's OK to create the public test subreddit |
| F | 6–7 Dec | Suganthi reviews the playtest post; `devvit upload` (not publish); demo post in the test subreddit; Devpost draft filled; submit after her confirmation, aiming for 8 Dec IST with a day of buffer | Suganthi's confirmation to post and submit |

As of 30 Nov 2026, a private playtest is running: app slug `tidemark231`, subreddit r/tidemark231_dev, daily post t3_1y2xgoj. The app has been uploaded, not published. Milestone D is in this build. Nothing public has been posted or submitted.
