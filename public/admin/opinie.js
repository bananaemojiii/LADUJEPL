// Review moderation panel. Data: /api/admin/reviews (needs ADMIN_TOKEN).
(function () {
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  let token = sessionStorage.getItem("ladujepl_admin") || "";
  let reviews = [];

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

  // ---------- render ----------
  function render() {
    if (reviews.length === 0) {
      $("rank").innerHTML = '<tr><td colspan="6" class="muted">Brak opinii.</td></tr>';
      return;
    }

    const rows = reviews.map(r => ({ ...r, stars: r.stars || "?" })).reverse(); // newest first
    $("rank").innerHTML = rows.map(r => `
      <tr>
        <td>${r.date ? new Date(r.date).toLocaleDateString("pl-PL") : "?"}</td>
        <td>${esc(String(r.station_id ?? "-"))}</td>
        <td><b>${esc(r.author ?? "-")}</b></td>
        <td class="r">${"★".repeat(r.stars)}</td>
        <td>${esc(r.comment ?? "-")}</td>
        <td class="r"><button class="btn ghost small danger" data-delete="${r.id}">Usuń</button></td>
      </tr>`).join("");
  }

  // ---------- delete ----------
  function showDelete(id) {
    const el = document.querySelector(`[data-delete="${id}"]`);
    if (!el) return;
    el.dataset.confirm = "1";
    el.textContent = "Na pewno usunąć?";
  }

  document.addEventListener("click", async e => {
    const t = e.target.closest("[data-delete]");
    if (!t) return;
    if (t.dataset.confirm !== "1") { showDelete(Number(t.dataset.delete)); return; }
    try {
      await api(`/api/admin/reviews/${t.dataset.delete}`, { method: "DELETE" });
      reviews = reviews.filter(r => r.id != t.dataset.delete);
      t.dataset.confirm = "";
      t.textContent = "Usuń";
      render();
    } catch (err) { alert(err.message); }
  });

  // ---------- login ----------
  function showLogin(msg) {
    $("app").hidden = true; $("logout").hidden = true; $("login").hidden = false;
    $("login-msg").textContent = msg || "";
  }
  async function load() {
    reviews = await api("/api/admin/reviews");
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