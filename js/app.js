// ŁADUJE.PL — station map + list with filters.
// Data comes from data/stations.json (demo data for now; target source: EIPA / UDT).

const map = L.map("map").setView([52.07, 19.48], 6); // centre of Poland
L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
  maxZoom: 18,
  attribution: "&copy; OpenStreetMap"
}).addTo(map);

const layer = L.layerGroup().addTo(map);
const els = {
  q: document.getElementById("q"),
  connector: document.getElementById("connector"),
  power: document.getElementById("power"),
  list: document.getElementById("stations"),
  count: document.getElementById("count")
};
document.getElementById("year").textContent = new Date().getFullYear();

let stations = [];

const norm = s => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/ł/g, "l");
const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

function popup(s) {
  const nav = `https://www.google.com/maps/dir/?api=1&destination=${s.lat},${s.lng}`;
  return `<strong>${esc(s.name)}</strong><br>${esc(s.address)}, ${esc(s.city)}<br>
    ${s.connectors.map(esc).join(", ")} · do ${s.maxPowerKw} kW · ${s.points} pkt.<br>
    ${s.open24h ? "Czynna 24/7" : "Ograniczone godziny"}<br>
    <a href="${nav}" target="_blank" rel="noopener">Nawiguj →</a>`;
}

function render() {
  const q = norm(els.q.value.trim());
  const conn = els.connector.value;
  const minKw = Number(els.power.value);

  const shown = stations.filter(s =>
    (!q || norm(`${s.name} ${s.city} ${s.address}`).includes(q)) &&
    (!conn || s.connectors.includes(conn)) &&
    s.maxPowerKw >= minKw
  );

  layer.clearLayers();
  els.list.innerHTML = "";
  els.count.textContent = `(${shown.length})`;

  if (!shown.length) {
    els.list.innerHTML = `<li class="empty">Brak stacji dla tych filtrów.</li>`;
    return;
  }

  for (const s of shown) {
    const marker = L.marker([s.lat, s.lng]).bindPopup(popup(s)).addTo(layer);
    const li = document.createElement("li");
    li.innerHTML = `<h3>${esc(s.name)}</h3>
      <div class="addr">${esc(s.address)}, ${esc(s.city)}</div>
      <div class="tags">
        <span class="tag kw">${s.maxPowerKw} kW</span>
        ${s.connectors.map(c => `<span class="tag">${esc(c)}</span>`).join("")}
        ${s.open24h ? `<span class="tag">24/7</span>` : ""}
      </div>`;
    li.addEventListener("click", () => {
      map.setView([s.lat, s.lng], 14);
      marker.openPopup();
      document.getElementById("mapa").scrollIntoView({ behavior: "smooth" });
    });
    els.list.appendChild(li);
  }
}

["input", "change"].forEach(ev => document.getElementById("filters").addEventListener(ev, render));
document.getElementById("filters").addEventListener("submit", e => e.preventDefault());

fetch("data/stations.json")
  .then(r => r.json())
  .then(data => { stations = data; render(); })
  .catch(() => { els.list.innerHTML = `<li class="empty">Nie udało się wczytać danych.</li>`; });
