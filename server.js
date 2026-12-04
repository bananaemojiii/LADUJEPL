// ŁADUJE.PL server: serves the static site from /public and a small reviews API.
// Uses Postgres when DATABASE_URL is set (Railway); otherwise keeps reviews in memory (local dev).
const express = require("express");
const crypto = require("crypto");
const path = require("path");

const app = express();
// Express 4 doesn't catch rejected promises from async handlers; route them to the error handler.
for (const m of ["get", "post", "patch", "delete"]) {
  const orig = app[m].bind(app);
  app[m] = (path, ...handlers) => (handlers.length ? orig(path, ...handlers.map(h => (h.length === 4 ? h : (req, res, next) => Promise.resolve(h(req, res, next)).catch(next)))) : orig(path));
}
app.set("trust proxy", 1);
app.use(express.json({ limit: "10kb" }));
app.use(express.static(path.join(__dirname, "public"), { extensions: ["html"], maxAge: "5m" }));

// ---------- storage ----------
let db = null;
const memory = [];
let nextId = 1;

async function initDb() {
  if (!process.env.DATABASE_URL) {
    console.log("No DATABASE_URL: reviews are kept in memory only.");
    return;
  }
  const { Pool } = require("pg");
  db = new Pool({
    connectionString: process.env.DATABASE_URL,
    ssl: process.env.DATABASE_URL.includes("railway.internal") ? false : { rejectUnauthorized: false }
  });
  await db.query(`
    CREATE TABLE IF NOT EXISTS reviews (
      id SERIAL PRIMARY KEY,
      station_id TEXT NOT NULL,
      author TEXT NOT NULL,
      rating SMALLINT NOT NULL CHECK (rating BETWEEN 1 AND 5),
      comment TEXT NOT NULL DEFAULT '',
      ip_hash TEXT NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now()
    );
    CREATE INDEX IF NOT EXISTS reviews_station_idx ON reviews (station_id);
  `);
  console.log("Postgres ready.");
}

async function query(sql, params, memFn) {
  if (db) return (await db.query(sql, params)).rows;
  return memFn();
}

// ---------- helpers ----------
const SALT = process.env.IP_SALT || "ladujepl";
const ipHash = req => crypto.createHash("sha256").update(SALT + (req.ip || "")).digest("hex").slice(0, 32);
const clean = (s, max) => String(s || "").replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, max);
const validStation = id => /^(osm-[nwr]\d{1,15}|demo-\d{1,6})$/.test(id);
const DAY = 24 * 3600 * 1000;

// ---------- admin auth ----------
function adminAuth(req, res, next) {
  const token = process.env.ADMIN_TOKEN;
  const given = (req.get("authorization") || "").replace(/^Bearer\s+/i, "");
  const ok = token && given.length === token.length && crypto.timingSafeEqual(Buffer.from(given), Buffer.from(token));
  if (!ok) return res.status(401).json({ error: "Brak dostępu. Podaj poprawny token administratora." });
  res.set("Cache-Control", "no-store");
  next();
}

// ---------- API ----------
// Rating summary for every reviewed station: { stationId: { avg, count } }
app.get("/api/ratings", async (req, res) => {
  const rows = await query(
    "SELECT station_id, ROUND(AVG(rating)::numeric, 2)::float AS avg, COUNT(*)::int AS count FROM reviews GROUP BY station_id",
    [],
    () => {
      const m = {};
      for (const r of memory) (m[r.station_id] ||= []).push(r.rating);
      return Object.entries(m).map(([station_id, rs]) => ({
        station_id, avg: Math.round((rs.reduce((a, b) => a + b, 0) / rs.length) * 100) / 100, count: rs.length
      }));
    }
  );
  res.json(Object.fromEntries(rows.map(r => [r.station_id, { avg: r.avg, count: r.count }])));
});

// Reviews for one station, newest first
app.get("/api/reviews", async (req, res) => {
  const station = clean(req.query.station, 40);
  if (!validStation(station)) return res.status(400).json({ error: "Nieprawidłowa stacja." });
  const rows = await query(
    "SELECT id, author, rating, comment, created_at FROM reviews WHERE station_id = $1 ORDER BY created_at DESC LIMIT 100",
    [station],
    () => memory.filter(r => r.station_id === station).slice().reverse().slice(0, 100)
      .map(({ id, author, rating, comment, created_at }) => ({ id, author, rating, comment, created_at }))
  );
  res.json(rows);
});

// Add a review
app.post("/api/reviews", async (req, res) => {
  const station = clean(req.body.station, 40);
  const author = clean(req.body.author, 40);
  const comment = clean(req.body.comment, 1000);
  const rating = Number(req.body.rating);
  if (!validStation(station)) return res.status(400).json({ error: "Nieprawidłowa stacja." });
  if (author.length < 2) return res.status(400).json({ error: "Podaj swój nick (min. 2 znaki)." });
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) return res.status(400).json({ error: "Ocena musi być od 1 do 5." });
  if (req.body.website) return res.status(400).json({ error: "Spam." }); // honeypot field

  const ip = ipHash(req);
  const since = new Date(Date.now() - DAY);
  const recent = await query(
    "SELECT station_id FROM reviews WHERE ip_hash = $1 AND created_at > $2",
    [ip, since],
    () => memory.filter(r => r.ip_hash === ip && new Date(r.created_at) > since)
  );
  if (recent.some(r => r.station_id === station)) return res.status(429).json({ error: "Już oceniłeś tę stację dzisiaj." });
  if (recent.length >= 20) return res.status(429).json({ error: "Limit ocen na dziś wyczerpany. Wróć jutro!" });

  const row = await query(
    "INSERT INTO reviews (station_id, author, rating, comment, ip_hash) VALUES ($1,$2,$3,$4,$5) RETURNING id, author, rating, comment, created_at",
    [station, author, rating, comment, ip],
    () => {
      const r = { id: nextId++, station_id: station, author, rating, comment, ip_hash: ip, created_at: new Date().toISOString() };
      memory.push(r);
      return [{ id: r.id, author, rating, comment, created_at: r.created_at }];
    }
  );
  res.status(201).json(row[0]);
});

// Leaderboard: best stations (Bayesian average so 1 review can't top the chart), top reviewers, top cities by activity
app.get("/api/leaderboard", async (req, res) => {
  const all = await query(
    "SELECT station_id, author, rating, created_at FROM reviews",
    [],
    () => memory
  );
  const C = 3, M = 3.5; // prior: 3 virtual reviews of 3.5 stars
  const byStation = {}, byAuthor = {};
  for (const r of all) {
    (byStation[r.station_id] ||= []).push(r.rating);
    const a = r.author.toLowerCase();
    (byAuthor[a] ||= { author: r.author, count: 0, stations: new Set() });
    byAuthor[a].count++;
    byAuthor[a].stations.add(r.station_id);
  }
  const stations = Object.entries(byStation).map(([id, rs]) => {
    const sum = rs.reduce((x, y) => x + y, 0);
    return { id, count: rs.length, avg: Math.round((sum / rs.length) * 100) / 100, score: (C * M + sum) / (C + rs.length) };
  }).sort((a, b) => b.score - a.score || b.count - a.count).slice(0, 20);
  const reviewers = Object.values(byAuthor)
    .map(a => ({ author: a.author, reviews: a.count, stations: a.stations.size, points: a.count * 10 + a.stations.size * 5 }))
    .sort((a, b) => b.points - a.points).slice(0, 20);
  res.json({ stations, reviewers, totalReviews: all.length });
});

// Admin: get reviews (latest 200)
app.get("/api/admin/reviews", adminAuth, async (req, res) => {
  const rows = await query(
    "SELECT id, station_id, author, rating, comment, created_at FROM reviews ORDER BY created_at DESC LIMIT 200",
    [],
    () => memory.slice().reverse().slice(0, 200).map(({ id, station_id, author, rating, comment, created_at }) => ({ id, station_id, author, rating, comment, created_at }))
  );
  res.json(rows);
});

// Admin: delete review
app.delete("/api/admin/reviews/:id", adminAuth, async (req, res) => {
  const id = parseInt(req.params.id, 10);
  if (!db) {
    const i = memory.findIndex(m => m.id === id);
    if (i >= 0) { memory.splice(i, 1); return res.status(204).end(); }
    return res.status(404).json({ error: "Nie znaleziono." });
  }
  const result = await db.query("DELETE FROM reviews WHERE id = $1 RETURNING id", [id]);
  if (!result.rows.length) return res.status(404).json({ error: "Nie znaleziono." });
  res.status(204).end();
});

// Partner pipeline (admin only)
const partners = require("./partners")(app, () => db);

app.get("/healthz", (req, res) => res.send("ok"));

app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ error: "Błąd serwera. Spróbuj ponownie." });
});

const PORT = process.env.PORT || 3000;
initDb()
  .catch(err => { console.error("Database init failed, using memory:", err.message); db = null; })
  .then(() => partners.init())
  .catch(err => console.error("Partners init failed:", err.message))
  .finally(() => app.listen(PORT, () => console.log(`ŁADUJE.PL on http://localhost:${PORT}`)));
