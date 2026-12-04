"""Build public/data/eipa_prices.json from the official EIPA (UDT) open-data files.

EIPA publishes real ad-hoc prices per charging point in dynamic.json. Access is free but needs
an account: register at https://eipa.udt.gov.pl (reader access), then download these files
into one folder: station.json, pool.json, point.json, dynamic.json. Docs: https://eipa.udt.gov.pl/reader/docs

Usage: python3 scripts/eipa_prices.py <folder-with-eipa-files> public/data/eipa_prices.json

Output: [{"lat", "lng", "ac", "dc", "hpc", "ts"}] — lowest PLN/kWh price per station and power class.
The site matches these to map stations within ~80 m and shows them as "cena z EIPA" instead of the estimate.
Written against the documented schema; check the first run's output before publishing.
"""
import json, os, sys

src, out = sys.argv[1], sys.argv[2]
load = lambda name: json.load(open(os.path.join(src, name), encoding="utf-8"))["data"]

pools = {p["id"]: p for p in load("pool.json")}
stations = {s["id"]: s for s in load("station.json") if s.get("type") == "E"}
points = {p["id"]: p for p in load("point.json")}

best = {}  # station_id -> {"ac": price, "dc": ..., "hpc": ..., "ts": ...}
for d in load("dynamic.json"):
    point = points.get(d.get("point_id"))
    if not point or point.get("station_id") not in stations:
        continue
    kwh_prices = []
    for p in d.get("prices") or []:
        if str(p.get("unit", "")).lower() != "kwh":
            continue
        try:
            kwh_prices.append((float(str(p["price"]).replace(",", ".")), p.get("ts", "")))
        except (KeyError, ValueError):
            pass
    if not kwh_prices:
        continue
    price, ts = min(kwh_prices)
    if not 0.3 <= price <= 10:          # ignore obviously broken values
        continue
    power = max([c.get("power") or 0 for c in point.get("connectors", [])] +
                [c.get("power") or 0 for c in point.get("charging_solutions", [])] + [0])
    # DC detection: charging mode name contains "DC" (see dictionary.json); fall back to power
    modes = {c.get("mode") for c in point.get("charging_solutions", [])}
    kind = "hpc" if power >= 150 else ("dc" if power >= 40 or 4 in modes else "ac")
    entry = best.setdefault(point["station_id"], {})
    if kind not in entry or price < entry[kind]:
        entry[kind] = price
        entry["ts"] = max(entry.get("ts", ""), ts)

rows = []
for sid, prices in best.items():
    s = stations[sid]
    pool = pools.get(s.get("pool_id"), {})
    lat = s.get("latitude") or pool.get("latitude")
    lng = s.get("longitude") or pool.get("longitude")
    if lat is None or lng is None:
        continue
    rows.append({"lat": round(float(lat), 6), "lng": round(float(lng), 6), **prices})

json.dump(rows, open(out, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
print(len(rows), "stations with EIPA prices ->", out)
