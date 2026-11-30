# Tidemark — Devpost submission draft (NOT SUBMITTED)

**Tagline (keep short):** A daily sand-and-tide puzzle whose mark the community can leave behind.

**App listing:** https://developers.reddit.com/apps/tidemark231 (uploaded, **not** published — official rules ask entrants not to submit the app for publishing).

**Demo subreddit:** https://www.reddit.com/r/tidemark231/ (public, not mature, created 30 Nov 2026, 4:37 PM IST; u/CryptographerFew4094 is the moderator). Keep it under 200 members. Do not flip r/tidemark231_dev to public. Optional: also install the official Devvit Dev Bot so organisers can join.

**Demo post (today, playable):** https://www.reddit.com/r/tidemark231/comments/1y95isp/tidemark_mon_30_nov_the_tide_is_in/ — title “Tidemark · Mon 30 Nov · the tide is in” (`t3_1y95isp`). Created 30 Nov 2026, 4:38:20 PM IST (Asia/Calcutta) by AppInstall of tidemark231@0.0.5. Confirmed in `devvit logs` and by an unauthenticated fetch of the listing and the post (subreddit_type public, not removed, robot-indexable). Private playtest (login required, not for judges): https://www.reddit.com/r/tidemark231_dev/?playtest=tidemark231

**Video (optional; official limit under 1 minute):** a ~2 min 12 sec review cut was requested for Suganthi's review. ElevenLabs narration (Brooke, not a system voice) is saved locally at `/workspace/tidemark-demo/tidemark-demo-narration-brooke.mp3`. A 50-second official-cut narration (same voice, 47.9s) is at `/workspace/tidemark-demo/tidemark-demo-narration-50s-brooke.mp3`. Gameplay footage still needs a computerUse / box-desktop capture; the shot list is `/workspace/tidemark-demo/computeruse-record-brief.md`. Do not publish the video or submit on Devpost until she approves the finished cut.

**Repository:** https://github.com/suganthikannan093-hue/tidemark (public since 30 Nov 2026, 4:30 PM IST; unauthenticated `git ls-remote` and clone succeed).

**Feedback survey (optional, Feedback Award):** complete the official Developer Platform survey before the deadline.

Do **not** publish the app. Official overview and rules, re-checked 30 Nov 2026: upload and playtest only; publishing is not required and is discouraged. Do **not** submit this Devpost entry until Suganthi approves the demo video.

---

## Text description

Tidemark is a daily sand-and-tide puzzle that lives inside a Reddit post. Each morning a fresh beach appears, the same one for everyone, frozen in Redis from the UTC date (and yesterday's heritage rock). You get a shovel, a short budget, and a little chart of the shape the sea is meant to leave behind. Dig a channel or raise a dune, then call the tide. Water floods in from the southern sea through every connected low cell. The wet sand has to match the day's mark exactly.

Your first matching tide of the day is your official result — shovels, stars, and which try it was. The result sheet shows how the rest of the beach dug (a shovel-count histogram with your bar highlighted), your streak, and three next steps: share as a comment, walk the coastline, or visit the Stencil Shed. Practice runs never change the record. Older posts stay playable as archive puzzles.

The community layer is the point of the game, not a garnish:

- **Coastline.** Every official tide leaves a stamp of its strokes. Players have three seashells a day to leave on other people's stamps.
- **Heritage rock.** At midnight UTC the most-shelled stamp leaves a gold-ringed rock on tomorrow's beach, credited to that player, and the generator re-certifies the new puzzle so it stays solvable.
- **Share as a comment.** A separate button posts, as you, a server-written result: stars, shovels vs par, tide number, streak, and the day's mark as a small grid. It never spoils the strokes, and it can be used only once a day.
- **Stencil Shed.** Monday to Friday you draw a mark of your own. A server-side solver hangs only shapes the tide can actually paint, and records a par. One mark per player per week; three weekly shells to vote. Moderators can take a mark down. The most-shelled mark becomes Saturday's community tide. Sunday is a spring tide — the largest beach of the week, and the same community mark when it still certifies.

A scheduler posts the new tide at 00:00 UTC. Install, upgrade, the scheduler, and the moderator menu all share one idempotent path, so two overlapping calls cannot create two posts. Streaks are written to user flair. The solution never leaves the server; every official stroke is replayed and checked before it is recorded.

Built with Devvit Web (React, Hono, Redis, scheduled jobs, comments-as-user, flair, and subreddit menus). It does not call the open web and it does not use a language model.

---

## How this hits the judging criteria

**Delightful UX.** A harbour-chart visual identity (warm sand, verdigris water, brass and ink), not a default grid. First-play hints are short and contextual. "Hold chart" traces the mark over the beach. The tide animates in from the sea. Misses show the cells that flooded past the mark and the ones still dry. The result sheet is one card with a clear next step, not a stack of end screens.

**Polish.** The daily loop, official commits, share-as-comment, coastline, heritage, flair, scheduler, and Stencil Shed all run on the server with tests. `ensureDailyPost` is idempotent. The client stays playable in a local preview when Reddit is unavailable. Mobile and dark-mode styles are first-class. Copy, contrast, and touch targets were checked against a narrow web build; a signed-in pass in the Reddit iframe and on a phone is still needed before submit. The app follows Devvit rules and is uploaded, not published.

**Reddit-y.** The game is not "about Reddit". It is about a shared daily mark and a shore the community leaves behind. It uses comments as the player, streak flair, a moderator menu, a scheduler-posted custom post, Redis-backed community state, and a UGC shed that other players vote on with shells. Saturday's puzzle can literally be a mark a redditor drew.

**Daily Content.** A new, fair, solvable beach every UTC day, with a weekday difficulty curve (Monday small, Friday tight, Sunday the largest). The coastline and heritage rock carry yesterday into today. The Stencil Shed feeds a weekend community tide and a Sunday spring tide, so mid-week play changes the weekend. Archive posts stay playable.

This is an original game, not a port, so it is aimed at **Best Daily Game** and the Honourable Mentions, not Best Ported Daily Game.

---

## Built with

Devvit Web 0.15, React 19, Vite, Hono, Redis, a scheduled job, comments-as-user, user flair, subreddit menus, and a custom interactive post. No external HTTP, no language model.
