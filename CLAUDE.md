# ŁADUJE.PL: notes for Claude

- Node/Express server (`server.js`) + static site in `public/` (HTML/CSS/vanilla JS, no build step). Postgres on Railway via `DATABASE_URL`.
- Deploy: Railway project `ladujepl`, service `web`, auto-deploys from `main`.
- The site's text is in **Polish**. Code comments and commit messages are in English.
- Look: dark car-dashboard UI with cryptopunk pixel accents. Colours are in CSS variables in `public/css/style.css` (`--punk` #638596, `--volt` #c6ff3d). Pixel font: Silkscreen; body font: Inter.
- Two collaborators: one on macOS, one on Windows. Keep scripts cross-platform and line endings LF (see `.gitattributes`).
- Workflow: `git pull` → new branch → commit → pull request. Never push straight to `main`.
- Station data comes from OpenStreetMap (keep the ODbL attribution). Never invent stations or present guesses as facts: unknown power/connectors stay "?".
- User reviews: always escape on render (`esc()`), keep the server-side limits and honeypot.
- Partner links must stay labelled as sponsored (`rel="sponsored"`) and `go.html` must only redirect to whitelisted keys.
