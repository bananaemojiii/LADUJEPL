---
tags: [laduje, index]
updated: 2026-12-03
---
# ŁADUJE.PL — start here

Polish site for everything about charging electric cars. Earns from ads, partner (affiliate) links and advertisers.

## Links
- Live site: https://web-production-a1b7d1cb.up.railway.app (Railway project `ladujepl`, service `web`, deploys from `main`)
- Repo: https://github.com/bananaemojiii/LADUJEPL
- Partner panel (CFO): `/admin/partnerzy.html` — password is the `ADMIN_TOKEN` variable on Railway
- Partner deck (Figma Slides, CRAFT team): https://www.figma.com/slides/WFaUr8mCCu0ZevepG5B09b
- Night loop tracker (on the Mac mini): `~/Applications/ŁADUJE Harness.app` → http://127.0.0.1:4791

## Notes
- [[Night loop — local Qwen]]
- [[Partners and CFO model]]
- [[Partner deck]]
- [[Decisions]]

## What is built (Dec 2026)
- Charging calculator (main section): 23 cars, home/AC/DC options, costs vs petrol, shareable link
- Map of 2,817 OpenStreetMap stations (109 in Lubuskie), near-me distance + Google Maps directions
- Probable prices per operator (EV Klub Polska / elektromobilni.pl ranking, Nov 2026), "Najtaniej", disclaimer + white-glove CTA
- Reviews, ratings, recommended stations, leaderboard (Postgres)
- Advertise page (`reklama.html`), partner redirect `go.html` (whitelisted keys, sponsored)
- Partner pipeline with CFO ranking, Y2K charging GIF, pixel logo

## Open work
Tracked in beads: run `bd ready` in this folder. Biggest items: `reklama@laduje.pl` mailbox, analytics, domain on Railway, EIPA real prices, GreenWay pilot offer, review the Qwen draft PRs each morning.
