# ŁADUJE.PL: notes for Claude

- Static site (HTML/CSS/vanilla JS). No framework and no build step unless the team agrees to one.
- The site's text is in **Polish**. Code comments and commit messages are in English.
- Two collaborators: one on macOS, one on Windows. Keep scripts cross-platform and line endings LF (see `.gitattributes`).
- Workflow: `git pull` → new branch → commit → pull request. Never push straight to `main`.
- `data/stations.json` is DEMO data. Never present invented stations as real. Real data comes from EIPA (UDT).
- Partner links must stay labelled as sponsored (`rel="sponsored"`) and `go.html` must only redirect to whitelisted keys.
