// ŁADUJE.PL — map, filters, "near me", recommended stations, reviews.
// Station data: data/stations.json (from OpenStreetMap). Reviews: /api/* on our server.

const Geo = window.LadujeGeo;
const track = window.ladujeTrack || (() => {});
const LIST_LIMIT = 100;

const map = L.map("map", { zoomControl: false }).setView([52.07, 19.48], 6);
L.control.zoom({ position: "bottomright" }).addTo(map);
// Standard OSM tiles, turned dark with a CSS filter (see .dark-tiles in style.css)
L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
  maxZoom: 19, className: "dark-tiles",
  attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
}).addTo(map);

const pin = (cls = "") => L.divIcon({ className: "", html: `<div class="pin ${cls}"></div>`, iconSize: [18, 18], iconAnchor: [9, 9] });
const cluster = L.markerClusterGroup({ showCoverageOnHover: false, maxClusterRadius: 45 });
map.addLayer(cluster);
let meMarker = null;

const $ = id => document.getElementById(id);
const els = {
  q: $("q"), region: $("region"), connector: $("connector"), power: $("power"),
  list: $("stations"), count: $("count"), rec: $("recommended"), recList: $("rec-list"),
  geoMsg: $("geo-msg"), dialog: $("station-dialog"), detail: $("station-detail"),
  reviews: $("reviews"), form: $("review-form"), formMsg: $("review-msg")
};
$("year").textContent = new Date().getFullYear();

let stations = [];
let byId = new Map();
let ratings = {};
let me = null;          // user location
let current = null;     // station open in the dialog
const markers = new Map();

const norm = s => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/ł/g, "l");
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const stars = avg => "★★★★★".slice(0, Math.round(avg)) + "☆☆☆☆☆".slice(0, 5 - Math.round(avg));
const kwLabel = s => (s.maxPowerKw ? `${s.maxPowerKw} kW` : "moc ?");
const isRecommended = id => ratings[id] && ratings[id].count >= 3 && ratings[id].avg >= 4.3;

function distanceText(s) {
  return me ? Geo.format(Geo.estimate(me, s)) : "";
}

function stationItem(s) {
  const r = ratings[s.id];
  const li = document.createElement("li");
  li.innerHTML = `<h3>${isRecommended(s.id) ? '<span class="badge">★ Polecana</span> ' : ""}${esc(s.name)}</h3>
    <div class="addr">${esc([s.address, s.city].filter(Boolean).join(", "))}</div>
    ${me ? `<div class="dist">${distanceText(s)}</div>` : ""}
    <div class="tags">
      <span class="tag kw">${kwLabel(s)}</span>
      ${s.connectors.map(c => `<span class="tag">${esc(c)}</span>`).join("") || '<span class="tag dim">złącza: brak danych</span>'}
      ${s.open24h ? `<span class="tag">24/7</span>` : ""}
      ${r ? `<span class="tag rate">${stars(r.avg)} ${r.avg.toFixed(1)} (${r.count})</span>` : ""}
    </div>`;
  li.addEventListener("click", () => openStation(s));
  return li;
}

function filtered() {
  const q = norm(els.q.value.trim());
  const region = els.region.value, conn = els.connector.value, minKw = Number(els.power.value);
  return stations.filter(s =>
    (!q || s._search.includes(q)) &&
    (!region || s.region === region) &&
    (!conn || s.connectors.includes(conn)) &&
    (!minKw || s.maxPowerKw >= minKw)
  );
}

function render() {
  let shown = filtered();
  if (me) shown = shown.map(s => [Geo.haversineKm(me, s), s]).sort((a, b) => a[0] - b[0]).map(x => x[1]);

  cluster.clearLayers();
  cluster.addLayers(shown.map(s => markers.get(s.id)));

  els.count.textContent = `(${shown.length}${shown.length > LIST_LIMIT ? `, pokazujemy ${LIST_LIMIT}` : ""})`;
  els.list.innerHTML = "";
  if (!shown.length) els.list.innerHTML = `<li class="empty">Brak stacji dla tych filtrów.</li>`;
  shown.slice(0, LIST_LIMIT).forEach(s => els.list.appendChild(stationItem(s)));

  // Recommended: best-rated among the current results, else fastest 24/7 nearby/in region
  let rec = shown.filter(s => isRecommended(s.id)).sort((a, b) => ratings[b.id].avg - ratings[a.id].avg);
  els.recList.innerHTML = "";
  rec.slice(0, 3).forEach(s => els.recList.appendChild(stationItem(s)));
  els.rec.hidden = !rec.length;
}

function popupHtml(s) {
  return `<strong>${esc(s.name)}</strong><br>${esc(kwLabel(s))} · ${esc(s.connectors.join(", ") || "złącza ?")}
    ${me ? `<br>${distanceText(s)}` : ""}<br><a href="#" data-open="${s.id}">Szczegóły i opinie →</a>`;
}

document.addEventListener("click", e => {
  const a = e.target.closest("[data-open]");
  if (a) { e.preventDefault(); openStation(byId.get(a.dataset.open)); }
});

// ---------- station dialog + reviews ----------
async function openStation(s) {
  current = s;
  const r = ratings[s.id];
  els.detail.innerHTML = `
    <p class="kicker">// ${esc(s.city || "Polska")}${s.region ? " · " + esc(s.region) : ""}</p>
    <h2>${esc(s.name)}</h2>
    <p class="addr">${esc([s.address, s.city].filter(Boolean).join(", "))}${s.operator ? " · operator: " + esc(s.operator) : ""}</p>
    <div class="tags">
      <span class="tag kw">${kwLabel(s)}</span>
      ${s.connectors.map(c => `<span class="tag">${esc(c)}</span>`).join("")}
      ${s.points ? `<span class="tag">${s.points} stanowisk</span>` : ""}
      ${s.open24h ? `<span class="tag">24/7</span>` : ""}
    </div>
    <p class="big-rating">${r ? `${stars(r.avg)} <b>${r.avg.toFixed(1)}</b> · ${r.count} opinii` : "Brak opinii — bądź pierwszy!"}</p>
    ${me ? `<p class="dist">Od Ciebie: ${distanceText(s)} (szacunkowo)</p>` : ""}
    <div class="actions">
      <a class="btn" target="_blank" rel="noopener" href="${Geo.directionsUrl(s, me)}" data-track="directions">Trasa w Google Maps</a>
      <a class="btn ghost" target="_blank" rel="noopener" href="${Geo.placeUrl(s)}">Pokaż w Google Maps</a>
    </div>`;
  els.reviews.innerHTML = `<li class="empty">Ładowanie opinii…</li>`;
  els.formMsg.textContent = "";
  els.form.reset();
  els.form.author.value = localStorage.getItem("ladujepl_nick") || "";
  if (!els.dialog.open) els.dialog.showModal();
  map.setView([s.lat, s.lng], Math.max(map.getZoom(), 14));
  track("station_open", { station: s.id, city: s.city });

  try {
    const list = await fetch(`/api/reviews?station=${encodeURIComponent(s.id)}`).then(r => r.json());
    if (current !== s) return;
    els.reviews.innerHTML = list.length ? "" : `<li class="empty">Jeszcze nikt nie ocenił tej stacji.</li>`;
    list.forEach(rv => {
      const li = document.createElement("li");
      li.innerHTML = `<div class="rv-head"><b>${esc(rv.author)}</b> <span class="rate">${stars(rv.rating)}</span>
        <time>${new Date(rv.created_at).toLocaleDateString("pl-PL")}</time></div>
        ${rv.comment ? `<p>${esc(rv.comment)}</p>` : ""}`;
      els.reviews.appendChild(li);
    });
  } catch {
    els.reviews.innerHTML = `<li class="empty">Nie udało się wczytać opinii.</li>`;
  }
}

$("close-dialog").addEventListener("click", () => els.dialog.close());
els.dialog.addEventListener("click", e => { if (e.target === els.dialog) els.dialog.close(); });
els.dialog.addEventListener("click", e => { if (e.target.closest("[data-track=directions]")) track("directions_click", { station: current?.id }); });

els.form.addEventListener("submit", async e => {
  e.preventDefault();
  const f = new FormData(els.form);
  if (!f.get("rating")) { els.formMsg.textContent = "Wybierz liczbę gwiazdek."; return; }
  const body = { station: current.id, rating: Number(f.get("rating")), author: f.get("author"), comment: f.get("comment"), website: f.get("website") };
  els.formMsg.textContent = "Wysyłanie…";
  const res = await fetch("/api/reviews", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) { els.formMsg.textContent = data.error || "Coś poszło nie tak."; return; }
  localStorage.setItem("ladujepl_nick", body.author);
  track("review_added", { station: current.id, rating: body.rating });
  els.formMsg.textContent = "Dzięki! Twoja opinia jest już widoczna.";
  await loadRatings();
  render();
  openStation(current);
});

// ---------- near me ----------
$("near").addEventListener("click", async () => {
  els.geoMsg.hidden = false;
  els.geoMsg.textContent = "Ustalam Twoją lokalizację…";
  try {
    me = await Geo.locate();
    if (meMarker) meMarker.remove();
    meMarker = L.marker([me.lat, me.lng], { icon: pin("me"), zIndexOffset: 1000 }).addTo(map).bindPopup("Tu jesteś");
    els.region.value = "";
    render();
    const nearest = filtered().sort((a, b) => Geo.haversineKm(me, a) - Geo.haversineKm(me, b))[0];
    if (nearest) {
      map.fitBounds([[me.lat, me.lng], [nearest.lat, nearest.lng]], { padding: [60, 60], maxZoom: 14 });
      els.geoMsg.innerHTML = `Najbliższa: <b>${esc(nearest.name)}</b> — ${distanceText(nearest)}. Lista posortowana od najbliższych.`;
    }
    track("near_me");
  } catch (err) {
    els.geoMsg.textContent = err.message;
  }
});

// ---------- load ----------
async function loadRatings() {
  try { ratings = await fetch("/api/ratings").then(r => r.json()); } catch { ratings = {}; }
}

["input", "change"].forEach(ev => $("filters").addEventListener(ev, e => { if (e.target.id !== "near") render(); }));
$("filters").addEventListener("submit", e => e.preventDefault());
els.region.addEventListener("change", () => {
  if (els.region.value === "lubuskie") map.setView([52.2, 15.3], 8);
});

Promise.all([fetch("data/stations.json").then(r => r.json()), loadRatings()])
  .then(([data]) => {
    stations = data;
    for (const s of stations) {
      s._search = norm(`${s.name} ${s.city} ${s.address} ${s.operator}`);
      byId.set(s.id, s);
      markers.set(s.id, L.marker([s.lat, s.lng], { icon: pin(s.maxPowerKw >= 50 ? "fast" : "") }).bindPopup(() => popupHtml(s)));
    }
    $("total").textContent = stations.length.toLocaleString("pl-PL");
    // Start in Lubuskie (our first region) when linked with ?region=lubuskie
    if (new URLSearchParams(location.search).get("region") === "lubuskie") {
      els.region.value = "lubuskie";
      map.setView([52.2, 15.3], 8);
    }
    render();
    const open = new URLSearchParams(location.search).get("stacja");
    if (open && byId.has(open)) openStation(byId.get(open));
  })
  .catch(() => { els.list.innerHTML = `<li class="empty">Nie udało się wczytać danych.</li>`; });
