// ŁADUJE.PL — charging time & cost calculator.
// Model (estimate): energy into battery = capacity × (to − from); energy from the grid = that ÷ efficiency.
// AC time = grid energy ÷ min(charger, car's on-board AC charger).
// DC time: average ~70% of peak power up to 80%, ~30% of peak above 80% (charging curve taper).
// All state is mirrored in the URL so "Kopiuj link do wyniku" shares the exact result.

(function () {
  const track = window.ladujeTrack || (() => {});

  // Approximate specs: usable battery kWh, consumption kWh/100 km, max AC kW, max DC kW (0 = no DC)
  const CARS = [
    ["tesla-m3-lr", "Tesla Model 3 Long Range", 75, 17, 11, 250],
    ["tesla-m3", "Tesla Model 3 RWD", 57.5, 14.5, 11, 170],
    ["tesla-my-lr", "Tesla Model Y Long Range", 75, 17.5, 11, 250],
    ["vw-id3", "Volkswagen ID.3 Pro (58 kWh)", 58, 16, 11, 120],
    ["vw-id4", "Volkswagen ID.4 Pro (77 kWh)", 77, 18.5, 11, 135],
    ["skoda-enyaq", "Škoda Enyaq 85", 77, 17.5, 11, 135],
    ["skoda-elroq", "Škoda Elroq 85", 77, 16.5, 11, 175],
    ["kia-ev6", "Kia EV6 Long Range", 77.4, 17.5, 11, 233],
    ["hyundai-ioniq5", "Hyundai Ioniq 5 Long Range", 77.4, 18, 11, 220],
    ["hyundai-kona", "Hyundai Kona Electric 65 kWh", 64.8, 15.5, 11, 100],
    ["kia-niro", "Kia Niro EV", 64.8, 16, 11, 80],
    ["bmw-i4", "BMW i4 eDrive40", 81, 17, 11, 205],
    ["audi-q4", "Audi Q4 e-tron 45", 77, 18.5, 11, 175],
    ["mercedes-eqa", "Mercedes EQA 250+", 70.5, 17, 11, 100],
    ["volvo-ex30", "Volvo EX30 Extended Range", 64, 16.5, 11, 153],
    ["mg4", "MG4 Long Range", 61.7, 16.5, 11, 135],
    ["byd-atto3", "BYD Atto 3", 60.5, 16.5, 11, 88],
    ["renault-megane", "Renault Megane E-Tech 60 kWh", 60, 16, 22, 130],
    ["renault-5", "Renault 5 E-Tech 52 kWh", 52, 15, 11, 100],
    ["peugeot-e208", "Peugeot e-208 (51 kWh)", 48.1, 14.5, 7.4, 100],
    ["fiat-500e", "Fiat 500e 42 kWh", 37.3, 14, 11, 85],
    ["nissan-leaf", "Nissan Leaf 40 kWh", 39, 16, 6.6, 46],
    ["dacia-spring", "Dacia Spring", 25, 14, 7, 30]
  ].map(([id, name, kwh, cons, ac, dc]) => ({ id, name, kwh, cons, ac, dc }));

  const OPTS = [
    { id: "g230", name: "Gniazdko 230 V (2,3 kW)", kw: 2.3, type: "ac", price: "home", eff: 0.85 },
    { id: "wb7", name: "Wallbox 7,4 kW", kw: 7.4, type: "ac", price: "home", eff: 0.9 },
    { id: "wb11", name: "Wallbox 11 kW", kw: 11, type: "ac", price: "home", eff: 0.9 },
    { id: "ac22", name: "Stacja AC 22 kW", kw: 22, type: "ac", price: "ac", eff: 0.9 },
    { id: "dc50", name: "Stacja DC 50 kW", kw: 50, type: "dc", price: "dc50", eff: 0.95 },
    { id: "dc150", name: "Stacja DC 150 kW", kw: 150, type: "dc", price: "dc150", eff: 0.95 }
  ];

  // Probable gross prices (editable by the user).
  // Public stations: Polish market averages, Nov 2026 (EV Klub Polska / elektromobilni.pl ranking): AC 1.98, DC 2.63, HPC 2.74 zł/kWh.
  // Home: G11 all-in price incl. distribution, 2026 (~0.96–1.10 zł/kWh depending on supplier). Petrol: Pb95 max price, Nov 2026.
  const DEFAULT_PRICES = { home: 1.05, ac: 1.98, dc50: 2.63, dc150: 2.74, pb: 5.97 };
  const PRESETS = { g11: { home: 1.1 }, g12: { home: 0.7 } };
  const PETROL_L_100KM = 7;

  const $ = id => document.getElementById(id);
  const el = {
    car: $("c-car"), kwh: $("c-kwh"), cons: $("c-cons"), from: $("c-from"), to: $("c-to"),
    fromV: $("c-from-v"), toV: $("c-to-v"), opts: $("c-opts"), start: $("c-start"), ready: $("c-ready"),
    time: $("c-time"), cost: $("c-cost"), range: $("c-range"), compare: $("c-compare"), svg: $("car-svg"),
    prices: { home: $("p-home"), ac: $("p-ac"), dc50: $("p-dc50"), dc150: $("p-dc150"), pb: $("p-pb") }
  };
  if (!el.car) return;

  const zl = n => `${Math.round(n).toLocaleString("pl-PL")} zł`;
  const zl2 = n => `${n.toLocaleString("pl-PL", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} zł`;
  const fmtTime = h => {
    const m = Math.round(h * 60);
    return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${m % 60} min`;
  };
  const num = (input, fallback) => {
    const v = parseFloat(String(input.value).replace(",", "."));
    return Number.isFinite(v) && v > 0 ? v : fallback;
  };

  let selected = "wb11";

  function car() {
    const base = CARS.find(c => c.id === el.car.value) || CARS[0];
    return { ...base, kwh: num(el.kwh, base.kwh), cons: num(el.cons, base.cons) };
  }

  function prices() {
    const p = {};
    for (const k in el.prices) p[k] = num(el.prices[k], DEFAULT_PRICES[k]);
    return p;
  }

  function compute(c, from, to, opt, p) {
    const delta = (c.kwh * (to - from)) / 100;
    if (delta <= 0) return null;
    const grid = delta / opt.eff;
    let hours, limited = false;
    if (opt.type === "ac") {
      const kw = Math.min(opt.kw, c.ac);
      limited = c.ac < opt.kw;
      hours = grid / kw;
    } else {
      if (!c.dc) return { unavailable: true };
      const peak = Math.min(opt.kw, c.dc);
      limited = c.dc < opt.kw;
      const e1 = (c.kwh * Math.max(0, Math.min(to, 80) - from)) / 100;
      const e2 = (c.kwh * Math.max(0, to - Math.max(from, 80))) / 100;
      hours = e1 / (peak * 0.7) + e2 / (peak * 0.3);
    }
    return { hours, grid, cost: grid * p[opt.price], km: (delta / c.cons) * 100, limited };
  }

  function drawCar(from, to) {
    // Pixel car with a 20-cell battery: teal = charge you have, volt = charge you add.
    const cells = 20, cw = 4, x0 = 46, y0 = 41;
    let svg = `
      <rect x="0" y="62" width="160" height="2" fill="#262a31"/>
      <rect x="4" y="24" width="14" height="38" fill="#1c1f24" stroke="#0b0c0e"/>
      <rect x="7" y="28" width="8" height="9" fill="#638596"/>
      <rect x="9" y="30" width="4" height="5" fill="#c6ff3d" class="blink"/>
      <path d="M11 44 C 11 66, 30 64, 34 46" fill="none" stroke="#8b929c" stroke-width="2"/>
      <polygon points="30,56 32,44 50,34 64,28 104,28 122,38 146,42 150,50 150,56" fill="#d6dee6" stroke="#0b0c0e"/>
      <polygon points="56,31 82,31 82,39 48,39" fill="#46a0c8" stroke="#0b0c0e"/>
      <polygon points="86,31 102,31 116,39 86,39" fill="#46a0c8" stroke="#0b0c0e"/>
      <rect x="30" y="45" width="5" height="4" fill="#ff3c5a"/>
      <rect x="142" y="45" width="6" height="3" fill="#fff0a0"/>
      <rect x="33" y="42" width="4" height="4" fill="#c6ff3d" stroke="#0b0c0e"/>
      <rect x="${x0 - 2}" y="${y0 - 2}" width="${cells * cw + 3}" height="11" fill="#0b0c0e"/>`;
    for (let i = 0; i < cells; i++) {
      const pct = ((i + 1) / cells) * 100;
      const fill = pct <= from ? "#638596" : pct <= to ? "#c6ff3d" : "#262a31";
      svg += `<rect x="${x0 + i * cw}" y="${y0}" width="${cw - 1}" height="7" fill="${fill}"/>`;
    }
    for (const wx of [56, 128]) {
      svg += `<circle cx="${wx}" cy="58" r="9" fill="#0b0c0e"/><circle cx="${wx}" cy="58" r="4" fill="#8b929c"/>`;
    }
    el.svg.innerHTML = svg;
  }

  function render(fromUser) {
    let from = +el.from.value, to = +el.to.value;
    if (to <= from) {
      if (fromUser === "from") to = Math.min(100, from + 5), el.to.value = to;
      else from = Math.max(0, to - 5), el.from.value = from;
    }
    el.fromV.textContent = `${from}%`;
    el.toV.textContent = `${to}%`;
    el.from.style.setProperty("--val", `${(from / 95) * 100}%`);
    el.to.style.setProperty("--val", `${((to - 5) / 95) * 100}%`);

    const c = car(), p = prices();
    el.opts.innerHTML = "";
    let sel = null;
    const results = OPTS.map(o => compute(c, from, to, o, p));
    // Cheapest option (ties go to the faster one), and cheapest public station option
    const best = filter => OPTS.reduce((bi, o, i) => {
      const r = results[i];
      if (!r || r.unavailable || !filter(o)) return bi;
      if (bi < 0) return i;
      const b = results[bi];
      return Math.round(r.cost) < Math.round(b.cost) || (Math.round(r.cost) === Math.round(b.cost) && r.hours < b.hours) ? i : bi;
    }, -1);
    const cheapestIdx = best(() => true);
    const publicIdx = best(o => o.price !== "home");
    for (const [i, o] of OPTS.entries()) {
      const r = results[i];
      const li = document.createElement("li");
      const disabled = !r || r.unavailable;
      if (o.id === selected && !disabled) sel = { o, r };
      li.className = (o.id === selected ? "on" : "") + (disabled ? " off" : "");
      li.innerHTML = `<label><input type="radio" name="c-opt" value="${o.id}" ${o.id === selected ? "checked" : ""} ${disabled ? "disabled" : ""}>
        <span class="o-name">${o.name}${i === cheapestIdx ? ' <em class="cheap-badge">Najtaniej</em>' : ""}${i === publicIdx && i !== cheapestIdx ? ' <em class="cheap-badge alt">Najtaniej na trasie</em>' : ""}${r && r.limited ? `<small>auto ładuje maks. ${o.type === "ac" ? c.ac : c.dc} kW</small>` : ""}</span>
        <span class="o-time">${disabled ? "brak DC" : fmtTime(r.hours)}</span>
        <span class="o-cost">${disabled ? "" : zl(r.cost)}</span></label>`;
      el.opts.appendChild(li);
    }
    if (!sel) { // selected option unavailable (e.g. car without DC): fall back to 11 kW wallbox
      selected = "wb11";
      return render();
    }

    // Wallbox partner link for home charging options
    if (sel.o.price === "home") {
      el.opts.appendChild(document.createElement("p"));
      const p = el.opts.lastElementChild;
      p.style.marginTop = "8px";
      p.style.color = "var(--muted)";
      p.style.fontSize = "13px";
      p.innerHTML = `<a href="go.html?p=wallbox" rel="sponsored nofollow" target="_blank">Zamów wallbox z montażem →</a> <span class="partner-label">partner</span>`;
    }

    el.time.textContent = fmtTime(sel.r.hours);
    el.cost.textContent = zl(sel.r.cost);
    el.range.textContent = `+${Math.round(sel.r.km).toLocaleString("pl-PL")} km`;

    const [hh, mm] = (el.start.value || "21:00").split(":").map(Number);
    const endMin = hh * 60 + mm + Math.round(sel.r.hours * 60);
    const days = Math.floor(endMin / 1440);
    const t = `${String(Math.floor((endMin % 1440) / 60)).padStart(2, "0")}:${String(endMin % 60).padStart(2, "0")}`;
    const dayTxt = days === 0 ? "" : days === 1 ? " następnego dnia" : ` za ${days} dni`;
    el.ready.innerHTML = `Gotowe o <b>${t}</b>${dayTxt}. Z sieci: <b>${sel.r.grid.toLocaleString("pl-PL", { minimumFractionDigits: 1, maximumFractionDigits: 1 })} kWh</b>.`;

    const per100 = (c.cons / sel.o.eff) * p[sel.o.price];
    const petrol = PETROL_L_100KM * p.pb;
    el.compare.innerHTML = `Przejechanie 100 km kosztuje <b>${zl2(per100)}</b> przy wybranym ładowaniu.
      Auto benzynowe spalające ${PETROL_L_100KM} l/100 km: <b>${zl2(petrol)}</b>
      ${per100 < petrol ? `— oszczędzasz <b>${zl2(petrol - per100)}</b> na każde 100 km.` : "."}`;

    drawCar(from, to);
    saveUrl();
  }

  // ---------- URL state ----------
  function saveUrl() {
    const q = new URLSearchParams(location.search);
    const base = CARS.find(c => c.id === el.car.value);
    q.set("auto", el.car.value);
    q.set("od", el.from.value);
    q.set("do", el.to.value);
    q.set("gdzie", selected);
    q.set("start", el.start.value);
    num(el.kwh, 0) !== base.kwh ? q.set("kwh", el.kwh.value) : q.delete("kwh");
    num(el.cons, 0) !== base.cons ? q.set("zuzycie", el.cons.value) : q.delete("zuzycie");
    for (const k in el.prices) {
      num(el.prices[k], 0) !== DEFAULT_PRICES[k] ? q.set(`c_${k}`, el.prices[k].value) : q.delete(`c_${k}`);
    }
    history.replaceState(null, "", `${location.pathname}?${q}${location.hash}`);
  }

  function loadUrl() {
    const q = new URLSearchParams(location.search);
    if (CARS.some(c => c.id === q.get("auto"))) el.car.value = q.get("auto");
    setCarSpecs();
    if (q.get("kwh")) el.kwh.value = q.get("kwh");
    if (q.get("zuzycie")) el.cons.value = q.get("zuzycie");
    if (q.get("od") !== null && !isNaN(+q.get("od"))) el.from.value = q.get("od");
    if (q.get("do") !== null && !isNaN(+q.get("do"))) el.to.value = q.get("do");
    if (OPTS.some(o => o.id === q.get("gdzie"))) selected = q.get("gdzie");
    if (/^\d{2}:\d{2}$/.test(q.get("start") || "")) el.start.value = q.get("start");
    for (const k in el.prices) el.prices[k].value = q.get(`c_${k}`) || DEFAULT_PRICES[k].toFixed(2);
  }

  function setCarSpecs() {
    const c = CARS.find(x => x.id === el.car.value);
    el.kwh.value = c.kwh;
    el.cons.value = c.cons;
  }

  // ---------- wire up ----------
  el.car.innerHTML = CARS.map(c => `<option value="${c.id}">${c.name}</option>`).join("");
  loadUrl();

  el.car.addEventListener("change", () => { setCarSpecs(); render(); track("calc_car", { car: el.car.value }); });
  el.from.addEventListener("input", () => render("from"));
  el.to.addEventListener("input", () => render("to"));
  [el.kwh, el.cons, el.start, ...Object.values(el.prices)].forEach(i => i.addEventListener("input", () => render()));
  el.opts.addEventListener("change", e => { if (e.target.name === "c-opt") { selected = e.target.value; render(); } });
  $("calc-form").addEventListener("submit", e => e.preventDefault());

  document.querySelectorAll("[data-preset]").forEach(b => b.addEventListener("click", () => {
    const k = b.dataset.preset;
    const vals = k === "reset" ? DEFAULT_PRICES : PRESETS[k];
    for (const key in vals) el.prices[key].value = vals[key].toFixed(2);
    if (k === "g12" && OPTS.find(o => o.id === selected).price !== "home") selected = "wb11";
    render();
  }));

  $("c-copy").addEventListener("click", async e => {
    saveUrl();
    try {
      await navigator.clipboard.writeText(location.href);
      e.target.textContent = "Skopiowano ✓";
    } catch {
      prompt("Skopiuj link:", location.href);
    }
    track("calc_share", { car: el.car.value });
    setTimeout(() => (e.target.textContent = "Kopiuj link do wyniku"), 2000);
  });

  render();
})();
