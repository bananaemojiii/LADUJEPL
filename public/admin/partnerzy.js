// Partner pipeline + CFO ranking. Data: /api/admin/partners (needs ADMIN_TOKEN).
(function () {
  const BASE_VISITS = 3000;
  const STATUS = { nowy: "Nowy", kontakt: "Pierwszy kontakt", rozmowy: "Rozmowy", oferta: "Oferta wysłana", podpisany: "Podpisany", odrzucony: "Odrzucony / nie teraz" };
  const $ = id => document.getElementById(id);
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const zl = n => `${Math.round(n).toLocaleString("pl-PL")} zł`;

  let token = sessionStorage.getItem("ladujepl_admin") || "";
  let partners = [];
  let editing = null;

  async function api(path, opts = {}) {
    const res = await fetch(path, {
      ...opts,
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}`, ...(opts.headers || {}) }
    });
    if (res.status === 401) { showLogin("Token nieprawidłowy albo wygasł."); throw new Error("401"); }
    if (res.status === 204) return null;
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || "Błąd serwera.");
    return data;
  }

  // ---------- CFO model ----------
  function model(p) {
    const visits = Number($("visits").value) || 0;
    const horizon = Number($("horizon").value) || 12;
    const revenue = p.monthly_revenue * (p.traffic_based ? visits / BASE_VISITS : 1);
    const prob = p.status === "podpisany" ? 1 : p.status === "odrzucony" ? 0 : p.probability;
    const months = Math.max(0, horizon - (p.status === "podpisany" ? 0 : p.months_to_close));
    const value = prob * revenue * months;
    return { revenue, prob, months, value, perEffort: value / Math.max(1, p.effort) };
  }

  function render() {
    const rows = partners.map(p => ({ p, m: model(p) })).sort((a, b) => b.m.value - a.m.value || b.p.fit - a.p.fit);
    const active = rows.filter(r => r.p.status !== "odrzucony");

    $("k-pot").textContent = zl(active.reduce((s, r) => s + r.m.revenue, 0));
    $("k-ev").textContent = zl(active.reduce((s, r) => s + r.m.value, 0));
    $("k-signed").textContent = zl(rows.filter(r => r.p.status === "podpisany").reduce((s, r) => s + r.m.revenue, 0));
    $("k-count").textContent = `${active.length} / ${rows.length}`;

    // Recommendation: highest risk-adjusted value among active partners with fit >= 3
    const best = active.find(r => r.p.fit >= 3 && r.p.status !== "podpisany") || active[0];
    // Small team: after the best deal, rank by value per unit of effort
    const next = active.filter(r => r !== best && r.p.fit >= 3 && r.p.status !== "podpisany").sort((a, b) => b.m.perEffort - a.m.perEffort).slice(0, 2);
    const skip = rows.filter(r => r.p.fit <= 2 || r.p.status === "odrzucony");
    $("reco").innerHTML = best ? `
      <div class="reco-main">
        <p class="kicker">// rekomendacja CFO</p>
        <h2>Zacznij od: <span>${esc(best.p.name)}</span></h2>
        <p class="reco-num"><b>${zl(best.m.value)}</b> wartości ważonej w ${$("horizon").value} mies. ·
          ${zl(best.m.revenue)}/mies. po podpisaniu · szansa ${Math.round(best.m.prob * 100)}% · start za ${best.p.months_to_close} mies.</p>
        <p>${esc(best.p.rationale)}</p>
        <p class="reco-step"><b>Następny krok:</b> ${esc(best.p.next_step || "—")}</p>
        <button class="btn ghost small" data-edit="${best.p.id}">Otwórz kartę</button>
      </div>
      <div class="reco-side">
        <h3>Potem (najlepszy zwrot z wysiłku)</h3>
        <ol>${next.map(r => `<li><a href="#" data-edit="${r.p.id}">${esc(r.p.name)}</a> <small>${zl(r.m.value)} · ${zl(r.m.perEffort)} na pkt wysiłku<br>${esc(r.p.next_step || "")}</small></li>`).join("") || "<li class='muted'>Brak</li>"}</ol>
        <h3>Nie teraz</h3>
        <ul>${skip.map(r => `<li><a href="#" data-edit="${r.p.id}">${esc(r.p.name)}</a> <small>dopasowanie ${r.p.fit}/5</small></li>`).join("") || "<li class='muted'>Brak</li>"}</ul>
      </div>` : `<p class="muted">Dodaj pierwszego partnera.</p>`;

    $("rank").innerHTML = rows.map((r, i) => `
      <tr class="${r.p.status === "odrzucony" ? "dim" : ""}">
        <td><span class="pos">${i + 1}</span></td>
        <td><a href="#" data-edit="${r.p.id}"><b>${esc(r.p.name)}</b></a><small>${esc(r.p.segment)}</small></td>
        <td>${esc(r.p.revenue_model)}${r.p.traffic_based ? ' <span class="tag dim">zależy od ruchu</span>' : ""}</td>
        <td class="r">${zl(r.m.revenue)}</td>
        <td class="r">${Math.round(r.m.prob * 100)}%</td>
        <td class="r">${r.p.status === "podpisany" ? "—" : r.p.months_to_close + " mies."}</td>
        <td class="r">${dots(r.p.effort, "effort")}</td>
        <td class="r">${dots(r.p.fit, "fit")}</td>
        <td class="r strong">${zl(r.m.value)}</td>
        <td class="r">${zl(r.m.perEffort)}</td>
        <td><select data-status="${r.p.id}">${Object.entries(STATUS).map(([k, v]) => `<option value="${k}" ${k === r.p.status ? "selected" : ""}>${v}</option>`).join("")}</select></td>
      </tr>`).join("");

    $("pipeline").innerHTML = Object.entries(STATUS).map(([k, label]) => {
      const col = rows.filter(r => r.p.status === k);
      return `<div class="col"><h3>${label} <small>${col.length}</small></h3>
        ${col.map(r => `<button class="pcard" data-edit="${r.p.id}"><b>${esc(r.p.name)}</b><small>${zl(r.m.revenue)}/mies. · ${Math.round(r.m.prob * 100)}%</small></button>`).join("")}</div>`;
    }).join("");
  }

  const dots = (n, cls) => `<span class="dots ${cls}" title="${n}/5">${"■".repeat(n)}<i>${"■".repeat(5 - n)}</i></span>`;

  // ---------- edit ----------
  const form = $("edit-form");
  function openEdit(p) {
    editing = p;
    $("edit-title").textContent = p ? p.name : "Nowy partner";
    $("delete").hidden = !p;
    $("edit-msg").textContent = "";
    const v = p || { status: "nowy", effort: 3, fit: 3, probability: 0.2, months_to_close: 2, monthly_revenue: 500, traffic_based: false };
    for (const el of form.elements) {
      if (!el.name) continue;
      if (el.type === "checkbox") el.checked = !!v[el.name];
      else if (el.name === "probability") el.value = Math.round((v.probability || 0) * 100);
      else el.value = v[el.name] ?? "";
    }
    $("edit").showModal();
  }

  form.addEventListener("submit", async e => {
    e.preventDefault();
    const body = {};
    for (const el of form.elements) {
      if (!el.name) continue;
      body[el.name] = el.type === "checkbox" ? el.checked : el.value;
    }
    body.probability = Number(body.probability) / 100;
    $("edit-msg").textContent = "Zapisywanie…";
    try {
      const saved = editing
        ? await api(`/api/admin/partners/${editing.id}`, { method: "PATCH", body: JSON.stringify(body) })
        : await api("/api/admin/partners", { method: "POST", body: JSON.stringify(body) });
      const i = partners.findIndex(p => p.id === saved.id);
      if (i >= 0) partners[i] = saved; else partners.push(saved);
      $("edit").close();
      render();
    } catch (err) { if (err.message !== "401") $("edit-msg").textContent = err.message; }
  });

  $("delete").addEventListener("click", async () => {
    if (!editing) return;
    if ($("delete").dataset.confirm !== "1") { $("delete").dataset.confirm = "1"; $("delete").textContent = "Na pewno usunąć?"; return; }
    await api(`/api/admin/partners/${editing.id}`, { method: "DELETE" });
    partners = partners.filter(p => p.id !== editing.id);
    $("delete").dataset.confirm = ""; $("delete").textContent = "Usuń";
    $("edit").close();
    render();
  });
  $("edit").addEventListener("close", () => { $("delete").dataset.confirm = ""; $("delete").textContent = "Usuń"; });
  $("edit-close").addEventListener("click", () => $("edit").close());
  $("add").addEventListener("click", () => openEdit(null));

  document.addEventListener("click", e => {
    const t = e.target.closest("[data-edit]");
    if (t) { e.preventDefault(); openEdit(partners.find(p => p.id === Number(t.dataset.edit))); }
  });
  document.addEventListener("change", async e => {
    const id = e.target.dataset?.status;
    if (!id) return;
    const saved = await api(`/api/admin/partners/${id}`, { method: "PATCH", body: JSON.stringify({ status: e.target.value }) });
    partners[partners.findIndex(p => p.id === saved.id)] = saved;
    render();
  });
  ["visits", "horizon"].forEach(id => $(id).addEventListener("input", () => {
    localStorage.setItem(`ladujepl_cfo_${id}`, $(id).value);
    render();
  }));
  ["visits", "horizon"].forEach(id => { const v = localStorage.getItem(`ladujepl_cfo_${id}`); if (v) $(id).value = v; });

  // ---------- login ----------
  function showLogin(msg) {
    $("app").hidden = true; $("logout").hidden = true; $("login").hidden = false;
    $("login-msg").textContent = msg || "";
  }
  async function load() {
    partners = await api("/api/admin/partners");
    $("login").hidden = true; $("app").hidden = false; $("logout").hidden = false;
    render();
  }
  $("login-form").addEventListener("submit", e => {
    e.preventDefault();
    token = $("token").value.trim();
    sessionStorage.setItem("ladujepl_admin", token);
    load().catch(() => {});
  });
  $("logout").addEventListener("click", () => { sessionStorage.removeItem("ladujepl_admin"); token = ""; showLogin(); });

  token ? load().catch(() => {}) : showLogin();
})();
