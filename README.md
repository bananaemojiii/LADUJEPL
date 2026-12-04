# ŁADUJE.PL

The leading place in Poland for everything about charging electric cars: find the nearest station, see the distance and drive time, read and write reviews, and solve charging problems. It makes money from ads, advertisers (`/reklama`) and partner (affiliate) links.

Live: https://web-production-a1b7d1cb.up.railway.app (Railway deploys `main` automatically)

## Run it locally
Needs Node 20+.
```
npm install
npm run dev        # http://localhost:3000
```
Without `DATABASE_URL`, reviews are kept in memory and reset when the server restarts. On Railway they are saved in Postgres.

## Structure
- `server.js`: Express server. Serves `public/` and the reviews API.
- `public/index.html`: charging time & cost calculator (main section), then map, filters, "Blisko mnie" (near me), recommended stations, station details with reviews
- `public/ranking.html`: leaderboard (top stations and top reviewers)
- `public/reklama.html`: "advertise with us" page for companies
- `public/go.html`: partner-link redirect, whitelisted keys only (`go.html?p=wallbox`)
- `public/js/calc.js`: the calculator. Car specs (`CARS`), charging options (`OPTS`) and default prices (`DEFAULT_PRICES`) are at the top. State is kept in the URL for sharing.
- `public/js/geo.js`: distance and drive-time estimate from the user's location, Google Maps links
- `public/js/track.js`: traffic source (UTM) and event tracking
- `public/data/stations.json`: ~2,800 stations from OpenStreetMap (109 in Lubuskie)
- `public/img/`: pixel logo (`logo.svg`) and Y2K animation (`laduje-y2k.gif`)
- `scripts/osm_to_stations.py`: rebuilds `stations.json` from an OpenStreetMap (Overpass) export
- `scripts/make_gif.py`: renders the GIF (needs Pillow)

## API
- `GET /api/ratings`: `{ stationId: { avg, count } }`
- `GET /api/reviews?station=ID`: reviews for one station
- `POST /api/reviews`: `{ station, rating 1–5, author, comment }`. One review per station per person per day, max 20 a day.
- `GET /api/leaderboard`: top stations (Bayesian average) and top reviewers (10 points a review, +5 for each new station)

A station is marked "Polecana" (recommended) once it has 3 or more reviews averaging 4.3 or higher.

## Money
- **Advertisers:** the ad slots show "Twoja reklama tutaj" (your ad here) and link to `/reklama`. Swap in a paying advertiser's banner, or AdSense, when you have one. Contact: `reklama@laduje.pl` (create this mailbox).
- **Affiliate links:** put the real partner URLs in the `PARTNERS` object in `go.html`.

## Traffic sources and campaigns
`js/track.js` records where each visitor came from (UTM tags or referrer) and sends it with every event:
`visit`, `near_me`, `station_open`, `directions_click`, `review_added`, `partner_click`, `help_open`, `advertiser_contact`.
1. Create a free analytics account (Plausible or Google Analytics 4) and paste its script into `<head>`.
2. Give every campaign its own link, e.g. `https://laduje.pl/?utm_source=facebook&utm_medium=social&utm_campaign=lubuskie-start&region=lubuskie`
3. In the analytics dashboard, filter by `utm_source` / `utm_campaign`.

`?region=lubuskie` opens the map on Lubuskie. `?stacja=<id>` opens one station.

## Prices
- `public/data/prices.json`: **probable** ad-hoc prices per operator (AC / DC / DC 150+) and market averages, from the EV Klub Polska / elektromobilni.pl monthly ranking (Nov 2026). Update monthly. Stations without a known operator show the market average with `*`; stations whose AC/DC type is unknown show a range and are never recommended as cheapest.
- "💰 Najtaniej" (cheapest) box and "Sortuj: najtańsze" use these prices; the calculator marks the cheapest option.
- **Real prices from EIPA:** register for free reader access at https://eipa.udt.gov.pl, download `pool.json`, `station.json`, `point.json`, `dynamic.json` into a folder, then run
  `python3 scripts/eipa_prices.py <folder> public/data/eipa_prices.json`. The site picks the file up automatically and shows matching stations with "✓" (real EIPA price) instead of an estimate. Tested only on sample data in EIPA's documented format, so check the first real run.
- Partners who want real live prices and white-glove service are sent to `/reklama.html#white-glove`.

## Partner pipeline (private)
`/admin/partnerzy.html`: potential B2B partners saved in Postgres (`partners` table), with pipeline status, contacts, notes and a CFO ranking
(risk-adjusted value = chance × monthly revenue × months of revenue in the horizon; revenue for traffic-based deals scales with monthly visits).
Protected by the `ADMIN_TOKEN` variable on Railway; see it with `railway variables --service web --kv | grep ADMIN_TOKEN`.
Seed partners and their CFO assumptions are in `partners.js` (inserted once, then edited in the panel).

## Station data
Data © OpenStreetMap contributors (ODbL); the attribution must stay in the footer. Many stations have no power or connector info; these show "moc ?" and "brak danych". Next: merge in **EIPA** (UDT's official registry) for complete power, connector and price data.

## Roadmap
1. EIPA import, then a page per city (`/warszawa`, `/zielona-gora`…) for SEO.
2. Report a broken charger, photos in reviews, review moderation (delete/flag).
3. Exact driving distance via the Google Maps Routes API (needs an API key with billing).
4. Domain `laduje.pl`, analytics, cookie consent (RODO/GDPR).
