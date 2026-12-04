#!/usr/bin/env node
// Run with: node scripts/city_pages.mjs

import { readFileSync, writeFileSync, mkdirSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const dataPath = join(__dirname, '..', 'public', 'data', 'stations.json');
const miastoDir = join(__dirname, '..', 'public', 'miasto');

// Helper to escape HTML
function esc(s) {
  return String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

// Read stations data
const stations = JSON.parse(readFileSync(dataPath, 'utf-8'));

// Helper to generate city slug (lowercase, Polish letters to ASCII, spaces to hyphens)
function makeSlug(city) {
  return city.toLowerCase()
    .replace(/[^a-z0-9]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
}

// Filter for region="lubuskie" and group by city
const lubuskieCities = {};
for (const s of stations) {
  if (s.region === 'lubuskie' && s.city) {
    const slug = makeSlug(s.city);
    if (!lubuskieCities[slug]) {
      lubuskieCities[slug] = [];
    }
    lubuskieCities[slug].push(s);
  }
}

// Sort by count and take top 10
const sortedCities = Object.entries(lubuskieCities)
  .map(([slug, cities]) => ({ slug, cities, count: cities.length }))
  .sort((a, b) => b.count - a.count)
  .slice(0, 10);

// Create miasto directory if it doesn't exist
if (!fs.existsSync(miastoDir)) {
  mkdirSync(miastoDir, { recursive: true });
}

// Template for city page (based on ranking.html structure)
function buildCityHTML(cityName, slug, stationList) {
  const escapedCity = esc(cityName);
  const escapedPower = stationList.map(s => s.maxPowerKw > 0 ? `${s.maxPowerKw} kW` : '?').join('');
  
  // Build stations list HTML
  let stationsHTML = '';
  for (let i = 0; i < stationList.length; i++) {
    const s = stationList[i];
    const power = esc(s.maxPowerKw > 0 ? `${s.maxPowerKw} kW` : '?');
    const connectors = esc(s.connectors.join(', ')) || '?';
    const address = s.address ? esc(s.address) : '';
    
    let itemHTML = `<li><span class="pos">${i + 1}</span><div>`;
    if (s.name) {
      itemHTML += `<strong>${esc(s.name)}</strong>`;
    }
    if (address) {
      itemHTML += ` <small>· ${address}</small></div>`;
    } else {
      itemHTML += `</div>`;
    }
    itemHTML += `<small>`;
    itemHTML += `${escapedCity} ·`;
    const operator = esc(s.operator || 'nieznany operator');
    if (operator !== 'nieznany operator') {
      itemHTML += ` ${operator};`
    } else {
      itemHTML += ' ';
    }
    itemHTML += `${power}`;
    if (connectors !== '?') {
      itemHTML += ` · ${connectors}`;
    }
    itemHTML += `</small></li>`;
    
    stationsHTML += itemHTML;
  }

  // Build city HTML
  const html = `<!DOCTYPE html>
<html lang="pl">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escapedCity} — Ładowarki samochodów elektrycznych | ŁADUJE.PL</title>
  <meta name="description" content="${stationList.length} stacji ładowania w ${escapedCity}. Sprawdź dostępne punkty, moc i operatorów.">
  <link rel="icon" href="img/logo.svg" type="image/svg+xml">
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;700&family=Silkscreen:wght@400;700&display=swap" rel="stylesheet">
  <link rel="stylesheet" href="../css/style.css">
</head>
<body>
  <header class="top">
    <a class="logo" href="./"><img src="../img/logo.svg" alt="" width="32" height="32"><span>ŁADUJE<b>.PL</b></span></a>
    <nav>
      <a href="../#mapa">Mapa</a>
      <a href="../ranking.html">Ranking</a>
      <a class="nav-cta" href="../reklama.html">Reklamuj się</a>
    </nav>
  </header>

  <main class="adv">
    <p class="kicker">// stacje w mieście</p>
    <h1>${escapedCity}</h1>
    <p class="lead">${stationList.length} dostępnych punktów ładowania.</p>

    <div class="board">
      <section class="board-list">
        <ol id="stations" class="rank">
          ${stationsHTML}
        </ol>
      </section>
    </div>

    <div class="contact">
      <h2>Zobacz stacje</h2>
      <p>Najpopularniejsze miejsca ładowania w ${escapedCity}.</p>
      <a class="btn" href="../?q=${encodeURIComponent(cityName)}">Zobacz na mapie</a>
    </div>

    <div class="contact">
      <h2>Kalkulator</h2>
      <p>Sprawdź koszt ładowania dla stacji w pobliżu ${escapedCity}.</p>
      <a class="btn" href="../#kalkulator">Policz koszt ładowania</a>
    </div>
  </main>

  <footer class="foot"><p>Dane: © OpenStreetMap contributors (ODbL)</p></footer>

  <script src="../js/track.js"></script>
  <script>
    const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  </script>
</body>
</html>`;

  return html;
}

// Generate each city page
for (const { slug, cityName, count, cities: stationList } of sortedCities) {
  const html = buildCityHTML(cityName, slug, stationList);
  writeFileSync(join(miastoDir, `${slug}.html`), html);
}

// Helper to generate index.html listing all cities
function buildIndexHTML() {
  let citiesHTML = '';
  for (const { slug, count } of sortedCities) {
    const escSlug = slug.replace(/-/g, ' ');
    citiesHTML += `<li><a href="${slug}.html">${escSlug}</a> (${count} stacji)</li>`;
  }

  const totalStations = Object.values(lubuskieCities).reduce((a, b) => a + b.length, 0);
  
  return `<!DOCTYPE html>
<html lang="pl">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Miasta — Ładowarki samochodów elektrycznych | ŁADUJE.PL</title>
  <meta name="description" content="Lista miast w regionie lubuskie z dostępnymi stacjami ładowania.">
  <link rel="icon" href="img/logo.svg" type="image/svg+xml">
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;700&family=Silkscreen:wght@400;700&display=swap" rel="stylesheet">
  <link rel="stylesheet" href="css/style.css">
</head>
<body>
  <header class="top">
    <a class="logo" href="./"><img src="../img/logo.svg" alt="" width="32" height="32"><span>ŁADUJE<b>.PL</b></span></a>
    <nav>
      <a href="../#mapa">Mapa</a>
      <a href="../ranking.html">Ranking</a>
      <a class="nav-cta" href="../reklama.html">Reklamuj się</a>
    </nav>
  </header>

  <main class="adv">
    <p class="kicker">// miasta lubuskie</p>
    <h1>Miasta w regionie lubuskie</h1>
    <p class="lead">${sortedCities.length} miast z ${totalStations} stacjami.</p>

    <div class="boards">
      <section class="board">
        <ol id="cities" class="rank">
          ${citiesHTML}
        </ol>
      </section>
    </div>

    <div class="contact">
      <h2>Zobacz miasta</h2>
      <p>Posiadamy ${Object.keys(lubuskieCities).length} miast w regionie lubuskie.</p>
    </div>
  </main>

  <footer class="foot"><p>Dane: © OpenStreetMap contributors (ODbL)</p></footer>

  <script src="../js/track.js"></script>
</body>
</html>`;
}

const indexHtml = buildIndexHTML();
writeFileSync(join(miastoDir, 'index.html'), indexHtml);

console.log(`\nWygenerowano ${sortedCities.length} stron miast w public/miasto/:`);
for (const { slug, cityName } of sortedCities) {
  console.log(`  - ${slug}.html (${cityName}, ${Object.values(lubuskieCities)[makeSlug(cityName)].length} stacji)`);
}
