# ŁADUJE.PL

The leading place in Poland for everything about charging electric cars: find a station, check connectors and power, and solve charging problems. It makes money from ads and partner (affiliate) links.

## Run it locally
It's a static site with no build step. From this folder:

```
python3 -m http.server 8000      # Mac
py -m http.server 8000           # Windows
```

Then open http://localhost:8000

## Structure
- `index.html`: the page (search, map, list, ad slots, partner offers)
- `css/style.css`: styles
- `js/app.js`: map (Leaflet + OpenStreetMap) and filters
- `data/stations.json`: station data (**demo data for now**)
- `go.html`: partner-link redirect with a whitelist of keys (`go.html?p=wallbox`)

## Money
- **Ads:** paste the AdSense (or other network) script into `<head>` of `index.html` and replace the `.ad` placeholder boxes with ad units.
- **Affiliate links:** put the real partner URLs in the `PARTNERS` object in `go.html`.

## Traffic sources and campaigns
`js/track.js` records where each visitor came from (UTM tags or referrer) and sends it with every event:
`visit`, `partner_click` (which offers earn money) and `help_open` (which charging problems people have).
1. Create a free analytics account (Plausible or Google Analytics 4) and paste its script into `<head>`.
2. Give every campaign its own link, e.g.
   `https://laduje.pl/?utm_source=facebook&utm_medium=social&utm_campaign=grupa-ev-warszawa`
3. In the analytics dashboard, filter by `utm_source` / `utm_campaign` to see where the daily visits come from and which ones click offers.

## Roadmap
1. Import real data from **EIPA** (Ewidencja Infrastruktury Paliw Alternatywnych, run by UDT), the official Polish registry of charging stations.
2. A page per city (`/warszawa`, `/krakow`…) for SEO.
3. Prices per kWh, live station availability, user reviews.
4. Domain, hosting (GitHub Pages / Netlify / Cloudflare Pages), analytics, cookie consent (RODO/GDPR).
