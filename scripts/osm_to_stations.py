"""Convert an Overpass (OpenStreetMap) export of charging stations into data/stations.json.

Usage: python3 scripts/osm_to_stations.py poland.json places.json lubuskie_ids.json data/stations.json
Data © OpenStreetMap contributors, ODbL.
"""
import json, math, re, sys

src, places_f, lb_f, out = sys.argv[1:5]
els = json.load(open(src))["elements"]
lb_ids = {(e["type"], e["id"]) for e in json.load(open(lb_f))["elements"]}

# Grid index of places (city > town > village) for naming stations that have no addr:city.
rank = {"city": 0, "town": 1, "village": 2}
grid = {}
for p in json.load(open(places_f))["elements"]:
    name = p.get("tags", {}).get("name")
    if not name:
        continue
    key = (int(p["lat"] * 10), int(p["lon"] * 10))
    grid.setdefault(key, []).append((p["lat"], p["lon"], name, rank[p["tags"]["place"]]))

def nearest_place(lat, lon):
    best = None
    for dx in (-1, 0, 1):
        for dy in (-1, 0, 1):
            for plat, plon, name, r in grid.get((int(lat * 10) + dx, int(lon * 10) + dy), []):
                d = math.hypot(plat - lat, (plon - lon) * math.cos(math.radians(lat)))
                score = d * (1 + r * 0.6)  # prefer bigger places a little
                if best is None or score < best[0]:
                    best = (score, name)
    return best[1] if best else ""

SOCKETS = {"type2_combo": "CCS", "type2": "Type 2", "type2_cable": "Type 2",
           "chademo": "CHAdeMO", "tesla_supercharger": "Tesla"}

def kw(v):
    if not v:
        return 0
    m = re.findall(r"(\d+(?:[.,]\d+)?)\s*(kW|W|kVA)?", v, re.I)
    best = 0
    for num, unit in m:
        n = float(num.replace(",", "."))
        if unit and unit.lower() == "w":
            n /= 1000
        best = max(best, n)
    return best if best <= 1000 else 0

stations = []
for e in els:
    t = e.get("tags", {})
    if t.get("access") in ("private", "no") or t.get("motorcar") == "no":
        continue
    lat = e.get("lat") or e.get("center", {}).get("lat")
    lon = e.get("lon") or e.get("center", {}).get("lon")
    if lat is None:
        continue
    conns, power = [], 0
    for key, label in SOCKETS.items():
        if t.get(f"socket:{key}") not in (None, "no", "0"):
            if label not in conns:
                conns.append(label)
            power = max(power, kw(t.get(f"socket:{key}:output")))
    power = max(power, kw(t.get("charging_station:output")))
    city = t.get("addr:city") or nearest_place(lat, lon)
    street = " ".join(x for x in (t.get("addr:street") or t.get("addr:place"), t.get("addr:housenumber")) if x)
    operator = t.get("operator") or t.get("brand") or t.get("network") or ""
    name = t.get("name") or (f"{operator} — {city}" if operator else f"Stacja ładowania — {city}")
    try:
        points = int(t.get("capacity", "0").split(";")[0])
    except ValueError:
        points = 0
    stations.append({
        "id": f"osm-{e['type'][0]}{e['id']}",
        "name": name, "city": city, "address": street, "operator": operator,
        "lat": round(lat, 6), "lng": round(lon, 6),
        "connectors": conns, "maxPowerKw": round(power),
        "points": points, "open24h": t.get("opening_hours") == "24/7",
        "region": "lubuskie" if (e["type"], e["id"]) in lb_ids else ""
    })

stations.sort(key=lambda s: (s["region"] != "lubuskie", s["city"], s["name"]))
json.dump(stations, open(out, "w"), ensure_ascii=False, separators=(",", ":"))
print(len(stations), "stations,", sum(s["region"] == "lubuskie" for s in stations), "in lubuskie")
