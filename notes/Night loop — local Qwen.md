---
tags: [laduje, robot, qwen]
updated: 2026-12-03
---
# Night loop — local Qwen

Builds ŁADUJE.PL overnight on the Mac mini with the **local** model `qwen3.5:9b` (Ollama) through the Pi Durable harness. **Cost: $0.** No Claude, Codex, Cursor or paid Qwen cloud — see [[Decisions]].

## Where things are
| What | Where |
|---|---|
| Source | `~/Documents/CODING/PI DURABLE/robot/laduje/` (Mac Studio) |
| Running copy | `~/denpa-robot/laduje/` (Mac mini) |
| Task list | `~/denpa-robot/laduje/BACKLOG.md` (`- [ ]` open, `[x]` done + PR, `[!]` failed checks, `[?]` no change) |
| Rules for Qwen | `STANDING-ORDERS.md` |
| Log | `~/Library/Logs/Denpa/laduje-loop.log` |
| Tracker app | `~/Applications/ŁADUJE Harness.app` → http://127.0.0.1:4791 (launchd `ai.denpa.laduje-monitor`) |

## How it works
1. `laduje-loop.mjs --night` takes the top open task, makes a fresh copy of `main`, new branch `qwen/<date>-<task>`.
2. `qwen-build.mjs` runs Qwen with 6 tools limited to the repo: list, read, search, write, replace, check. `.env`, `.git`, `.beads`, Railway config and the lockfile are off limits.
3. The loop checks the work: `node --check` on changed JS, JSON parses, server boots and serves `/`, `/ranking.html`, `/reklama.html`, `/api/ratings`.
4. Passed → push branch + **draft** pull request. Failed → nothing pushed, task marked `[!]`, branch kept on the mini.
5. Repeats until the list is empty or 07:30. Never merges, never pushes to `main`, never deploys.

## Commands (on the mini)
- Status: `node ~/denpa-robot/laduje/laduje-loop.mjs --status`
- Start: tracker's **Start night** button, or `cd ~/denpa-robot/laduje && nohup caffeinate -is node laduje-loop.mjs --night >> ~/Library/Logs/Denpa/laduje-loop.log 2>&1 &`
- Stop: tracker's **Stop** button, or `pkill -f laduje-loop.mjs`
- Morning review: `gh pr list --repo bananaemojiii/LADUJEPL --draft`

## Tracker app
Status, current task, backlog, Qwen draft PRs, Ollama model, log, Qwen summaries. On top: the Monte Carlo partner race (see [[Partners and CFO model]]).
Port 4790 is taken by the robot dashboard, so the tracker uses 4791.

## First night (2026-12-03)
- 26 s test edit on a scratch repo: passed.
- Draft PRs: #1 wallbox partner link, #2 sitemap, #3 `?q=` search. #1 works but uses inline styles instead of the CSS class — needs review.
- Then: city page generator, review moderation API, review moderation page.
- A 9B model makes mistakes: review every draft before merging.
