// Potential partners (B2B pipeline) + CFO scoring inputs. Admin-only API, protected by ADMIN_TOKEN.
const crypto = require("crypto");

const STATUSES = ["nowy", "kontakt", "rozmowy", "oferta", "podpisany", "odrzucony"];
const FIELDS = {
  name: "text", segment: "text", website: "text", contact_name: "text", contact_email: "text", contact_phone: "text",
  how_to: "text", our_offer: "text", revenue_model: "text", traffic_based: "bool",
  monthly_revenue: "num", probability: "num", months_to_close: "int", effort: "int", fit: "int",
  rationale: "text", next_step: "text", status: "status", notes: "text"
};

// Seed: companies from the user's research note, plus CFO estimates (assumptions, editable in the UI).
// monthly_revenue = expected PLN/month for LADUJE.PL at ~3,000 visits/month once signed.
const SEED = [
  {
    name: "GreenWay Polska", segment: "Operator sieci ładowania", website: "https://greenwaypolska.pl",
    how_to: "Operator sieci ładowania — zarabia na każdej sesji. Właściciel atrakcyjnej nieruchomości (parking, hotel, centrum handlowe) może zgłosić lokalizację: operator instaluje sprzęt na swój koszt, a właściciel zarabia na dzierżawie lub podziale zysków.",
    our_offer: "Zweryfikowane ceny na żywo + wyróżnione stacje (327 w naszej bazie, największa sieć) + afiliacja abonamentów PLUS/MAX z kalkulatora.",
    revenue_model: "Sponsoring stacji + prowizja od abonamentów", traffic_based: true,
    monthly_revenue: 1500, probability: 0.35, months_to_close: 2, effort: 2, fit: 5,
    rationale: "Największa sieć w naszej bazie (327 stacji). Prywatna firma: szybsze decyzje niż spółka państwowa. Stawka DC 2,99 zł/kWh jest powyżej średniej rynkowej (2,63), więc potrzebują argumentów i widoczności — a niedawno obniżali ceny, czyli walczą o klienta. Abonamenty PLUS/MAX dają przychód powtarzalny z afiliacji.",
    next_step: "Znaleźć osobę od partnerstw/marketingu, wysłać 1-stronicową ofertę: wyróżnienie stacji + ceny na żywo, pilotaż 3 miesiące rozliczany za efekt."
  },
  {
    name: "ORLEN Charge (PKN Orlen)", segment: "Operator sieci ładowania", website: "https://orlencharge.pl",
    how_to: "Operator sieci ładowania — zarabia na każdej sesji. Właściciel nieruchomości może zgłosić lokalizację: instalacja na koszt operatora, dochód z dzierżawy lub podziału zysków.",
    our_offer: "Sponsoring kalkulatora / baneru głównego, ceny na żywo dla 1400+ punktów, kampanie regionalne.",
    revenue_model: "Sponsoring (stała opłata miesięczna)", traffic_based: false,
    monthly_revenue: 3000, probability: 0.15, months_to_close: 5, effort: 4, fit: 4,
    rationale: "Największy budżet marketingowy w branży i cena DC 2,69 zł/kWh blisko średniej. Ale to spółka kontrolowana przez państwo: długie procedury zakupowe, agencje mediowe, mała szansa przy obecnym ruchu. Wysoki potencjał, wolna i niepewna gotówka.",
    next_step: "Wrócić z danymi o ruchu (min. 3 miesiące analityki) i case study z pierwszym partnerem. Kontakt przez dom mediowy Orlenu."
  },
  {
    name: "Enelion", segment: "Producent stacji ładowania (AC/DC + chmura)", website: "https://enelion.com",
    how_to: "Producent stacji AC/DC z oprogramowaniem w chmurze — zarabia na sprzedaży sprzętu i oprogramowania. Firma techniczna/instalacyjna może zostać certyfikowanym instalatorem, partnerem serwisowym lub dealerem.",
    our_offer: "Leady na wallboxy z kalkulatora (użytkownik widzi, ile oszczędza ładując w domu) + karta „Domowe wallboxy” w ofertach.",
    revenue_model: "Prowizja za lead / sprzedaż wallboxa", traffic_based: true,
    monthly_revenue: 1000, probability: 0.3, months_to_close: 2, effort: 2, fit: 4,
    rationale: "Najlepsze dopasowanie do kalkulatora: każdy wynik pokazuje, że wallbox w domu jest kilka razy tańszy niż DC — to gotowy moment sprzedaży. Polska firma, krótka ścieżka decyzji. Ryzyko: sprzedają głównie przez instalatorów, model leadowy trzeba wynegocjować.",
    next_step: "Zapytać o program partnerski/dealerski i stawkę za lead; przygotować przycisk „Zamów wallbox z montażem” przy opcjach domowych w kalkulatorze."
  },
  {
    name: "Ekoenergetyka", segment: "Producent stacji ładowania (szybkie DC)", website: "https://ekoenergetyka.com.pl",
    how_to: "Polski lider szybkich stacji DC, duży eksport — zarabia na sprzedaży sprzętu. Firma techniczna może zostać certyfikowanym instalatorem, partnerem serwisowym lub dealerem.",
    our_offer: "Sekcja „Zbuduj stację” dla firm i właścicieli parkingów (leady B2B), artykuły sponsorowane.",
    revenue_model: "Leady B2B / content sponsorowany", traffic_based: false,
    monthly_revenue: 800, probability: 0.1, months_to_close: 6, effort: 3, fit: 2,
    rationale: "Sprzedaje drogie stacje DC firmom i operatorom, a nasi użytkownicy to kierowcy. Mała część ruchu to ich klienci. Sens dopiero, gdy zbudujemy ruch B2B (właściciele parkingów, hoteli).",
    next_step: "Odłożyć. Wrócić po uruchomieniu sekcji dla firm."
  },
  {
    name: "AB S.A.", segment: "Hurtownik elektroniki (ładowarki do telefonów/laptopów)", website: "https://www.ab.pl",
    how_to: "Największy dystrybutor elektroniki (Baseus, Anker, Xiaomi, Samsung, Apple) — zarabia na wolumenie. Współpraca: konto hurtowe B2B, zakup akcesoriów w cenach dystrybucyjnych i odsprzedaż we własnym sklepie, e-commerce lub na Allegro.",
    our_offer: "Ewentualnie sklep z akcesoriami samochodowymi (ładowarki USB do auta, kable).",
    revenue_model: "Marża ze sprzedaży (wymaga zakupu towaru)", traffic_based: true,
    monthly_revenue: 200, probability: 0.05, months_to_close: 3, effort: 5, fit: 1,
    rationale: "To inne „ładowarki”: akcesoria do elektroniki, nie do aut elektrycznych. To nie partner płacący nam, tylko dostawca — trzeba zamrozić gotówkę w towarze, prowadzić sklep, logistykę i zwroty. Poza naszym modelem biznesowym.",
    next_step: "Nie teraz."
  },
  {
    name: "G.R. Group", segment: "Hurtownik elektroniki (ładowarki do telefonów/laptopów)", website: "",
    how_to: "Duży dystrybutor akcesoriów (Baseus, Anker, Xiaomi, Samsung, Apple). Współpraca: konto hurtowe B2B, zakup w cenach dystrybucyjnych i odsprzedaż we własnym sklepie, e-commerce lub na Allegro.",
    our_offer: "Jak AB S.A. — tylko przy własnym sklepie z akcesoriami.",
    revenue_model: "Marża ze sprzedaży (wymaga zakupu towaru)", traffic_based: true,
    monthly_revenue: 200, probability: 0.05, months_to_close: 3, effort: 5, fit: 1,
    rationale: "Ten sam problem co AB S.A.: akcesoria do telefonów, nie ładowanie aut. Koszt kapitału obrotowego i obsługi sklepu, niska marża, brak związku z naszym ruchem.",
    next_step: "Nie teraz."
  }
];

function clean(v, type) {
  if (v === undefined) return undefined;
  if (type === "num") { const n = Number(v); return Number.isFinite(n) && n >= 0 ? n : 0; }
  if (type === "int") { const n = parseInt(v, 10); return Number.isFinite(n) && n >= 0 ? Math.min(n, 120) : 0; }
  if (type === "bool") return v === true || v === "true" || v === 1;
  if (type === "status") return STATUSES.includes(v) ? v : "nowy";
  return String(v ?? "").replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, "").trim().slice(0, 4000);
}

function pick(body, partial) {
  const out = {};
  for (const [k, t] of Object.entries(FIELDS)) {
    if (partial && body[k] === undefined) continue;
    out[k] = clean(body[k], t) ?? (t === "num" || t === "int" ? 0 : t === "bool" ? false : t === "status" ? "nowy" : "");
  }
  if (out.probability !== undefined) out.probability = Math.min(1, out.probability);
  if (out.effort !== undefined) out.effort = Math.min(5, Math.max(1, out.effort || 1));
  if (out.fit !== undefined) out.fit = Math.min(5, Math.max(1, out.fit || 1));
  return out;
}

module.exports = function mountPartners(app, getDb) {
  const memory = [];
  let nextId = 1;

  async function init() {
    const db = getDb();
    if (db) {
      await db.query(`
        CREATE TABLE IF NOT EXISTS partners (
          id SERIAL PRIMARY KEY,
          name TEXT NOT NULL UNIQUE, segment TEXT NOT NULL DEFAULT '', website TEXT NOT NULL DEFAULT '',
          contact_name TEXT NOT NULL DEFAULT '', contact_email TEXT NOT NULL DEFAULT '', contact_phone TEXT NOT NULL DEFAULT '',
          how_to TEXT NOT NULL DEFAULT '', our_offer TEXT NOT NULL DEFAULT '', revenue_model TEXT NOT NULL DEFAULT '',
          traffic_based BOOLEAN NOT NULL DEFAULT false,
          monthly_revenue NUMERIC NOT NULL DEFAULT 0, probability NUMERIC NOT NULL DEFAULT 0,
          months_to_close INT NOT NULL DEFAULT 0, effort INT NOT NULL DEFAULT 3, fit INT NOT NULL DEFAULT 3,
          rationale TEXT NOT NULL DEFAULT '', next_step TEXT NOT NULL DEFAULT '',
          status TEXT NOT NULL DEFAULT 'nowy', notes TEXT NOT NULL DEFAULT '',
          created_at TIMESTAMPTZ NOT NULL DEFAULT now(), updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
        )`);
      for (const p of SEED) {
        const row = pick(p);
        const keys = Object.keys(row);
        await db.query(
          `INSERT INTO partners (${keys.join(",")}) VALUES (${keys.map((_, i) => "$" + (i + 1)).join(",")}) ON CONFLICT (name) DO NOTHING`,
          keys.map(k => row[k])
        );
      }
    } else {
      for (const p of SEED) memory.push({ id: nextId++, ...pick(p), created_at: new Date(), updated_at: new Date() });
    }
  }

  const num = r => r && ({ ...r, monthly_revenue: Number(r.monthly_revenue), probability: Number(r.probability) });

  function auth(req, res, next) {
    const token = process.env.ADMIN_TOKEN;
    const given = (req.get("authorization") || "").replace(/^Bearer\s+/i, "");
    const ok = token && given.length === token.length && crypto.timingSafeEqual(Buffer.from(given), Buffer.from(token));
    if (!ok) return res.status(401).json({ error: "Brak dostępu. Podaj poprawny token administratora." });
    res.set("Cache-Control", "no-store");
    next();
  }

  app.get("/api/admin/partners", auth, async (req, res) => {
    const db = getDb();
    const rows = db ? (await db.query("SELECT * FROM partners ORDER BY id")).rows : memory;
    res.json(rows.map(num));
  });

  app.post("/api/admin/partners", auth, async (req, res) => {
    const row = pick(req.body || {});
    if (!row.name) return res.status(400).json({ error: "Podaj nazwę firmy." });
    const db = getDb();
    if (!db) {
      if (memory.some(m => m.name.toLowerCase() === row.name.toLowerCase())) return res.status(409).json({ error: "Partner o tej nazwie już istnieje." });
      const r = { id: nextId++, ...row, created_at: new Date(), updated_at: new Date() }; memory.push(r); return res.status(201).json(r);
    }
    const keys = Object.keys(row);
    try {
      const r = await db.query(`INSERT INTO partners (${keys.join(",")}) VALUES (${keys.map((_, i) => "$" + (i + 1)).join(",")}) RETURNING *`, keys.map(k => row[k]));
      res.status(201).json(num(r.rows[0]));
    } catch (e) {
      if (e.code === "23505") return res.status(409).json({ error: "Partner o tej nazwie już istnieje." });
      throw e;
    }
  });

  app.patch("/api/admin/partners/:id", auth, async (req, res) => {
    const id = parseInt(req.params.id, 10);
    const row = pick(req.body || {}, true);
    const keys = Object.keys(row);
    if (!keys.length) return res.status(400).json({ error: "Brak zmian." });
    const db = getDb();
    if (!db) {
      const r = memory.find(m => m.id === id);
      if (!r) return res.status(404).json({ error: "Nie znaleziono." });
      Object.assign(r, row, { updated_at: new Date() });
      return res.json(r);
    }
    const r = await db.query(
      `UPDATE partners SET ${keys.map((k, i) => `${k} = $${i + 1}`).join(", ")}, updated_at = now() WHERE id = $${keys.length + 1} RETURNING *`,
      [...keys.map(k => row[k]), id]
    );
    if (!r.rows.length) return res.status(404).json({ error: "Nie znaleziono." });
    res.json(num(r.rows[0]));
  });

  app.delete("/api/admin/partners/:id", auth, async (req, res) => {
    const id = parseInt(req.params.id, 10);
    const db = getDb();
    if (!db) { const i = memory.findIndex(m => m.id === id); if (i >= 0) memory.splice(i, 1); return res.status(204).end(); }
    await db.query("DELETE FROM partners WHERE id = $1", [id]);
    res.status(204).end();
  });

  return { init };
};
