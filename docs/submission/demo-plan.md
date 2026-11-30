# Tidemark demo plan

Official Devpost video is optional and should stay **under one minute** if submitted. Suganthi asked for a ~2–3 minute narrated review cut first; a 50-second official cut can be muxed from the same footage later.

Prefer recording the public demo post so judges see the real Reddit iframe: https://www.reddit.com/r/tidemark231/comments/1y95isp/tidemark_mon_30_nov_the_tide_is_in/ (r/tidemark231). The local preview (`npm run preview:local`) is the fallback for weekend-banner and archived-splash cuts (30 Nov 2026 is a Monday). Do not use r/tidemark231_dev for the review video if you can avoid it. Do not publish the video, or submit on Devpost, until Suganthi OKs the finished cut.

Local assets (not in git):

- Review narration (2:12, ElevenLabs Brooke): `/workspace/tidemark-demo/tidemark-demo-narration-brooke.mp3`
- Official-cut narration (0:48, same voice): `/workspace/tidemark-demo/tidemark-demo-narration-50s-brooke.mp3`
- Scripts: `/workspace/tidemark-demo/narration-2min.txt` and `narration-50s.txt`
- computerUse / box-desktop capture brief: `/workspace/tidemark-demo/computeruse-record-brief.md`

Suggested shape (aim for 45–55 seconds):

1. **Feed card (3s).** The inline splash: today's mark, "Open the beach".
2. **A short solve (15s).** Hold chart, dig two or three channels, call the tide, watch the flood hit the mark. Cut to the result sheet: stars, histogram, streak.
3. **Share and coastline (10s).** Tap **Share as a comment** (or show a posted comment). Open **Walk the coastline**, leave a shell, point at the gold-ringed heritage rock if one is on the beach.
4. **Stencil Shed (12s).** Open the shed, draw a small sea-touching mark, show the solver accept it and hang it. (Or show a pre-hung mark and leave a shell.)
5. **Weekend hook (8s).** Cut to Saturday's community tide banner ("today's mark was drawn by u/…") or Sunday's spring-tide banner. One line of voiceover: the most-shelled mark becomes the weekend tide.

On-screen or voice, name the Devvit pieces once: a scheduled daily post, Redis-frozen puzzles, comments as you, streak flair, a moderator menu, and player-made marks checked by a solver.

The official rules treat the video as optional. If time is short, still shoot this as a walkthrough of the public demo post, because judges may score from the post alone.

## Judging walkthrough (no video)

The public demo post should be self-explanatory:

- Today's mark and the shovel budget are visible without a wall of instructions.
- First-play hints appear only until the first official tide.
- After a solve, the result sheet offers share, coastline, and the shed — not a second end screen.
- The splash card in the feed is enough to understand the game before opening it.
- A Saturday or Sunday post during judging, if the calendar lines up, should show the community or spring-tide banner. If judging falls on a weekday, the shed and the README explain the weekend loop; the demo post should still have at least one hung mark and a coastline stamp.

Do not wait until the last minute to confirm the demo post loads while signed out (or with devvit-dev-bot installed).
