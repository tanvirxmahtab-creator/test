/* SwiftShip - admin dashboard
   Loads all deliveries, supports search/filter, and lets the admin
   update each delivery's status. */

document.addEventListener("DOMContentLoaded", () => {
  const tbody = document.getElementById("rows");
  const search = document.getElementById("search");
  const statusFilter = document.getElementById("statusFilter");
  const refreshBtn = document.getElementById("refreshBtn");

  const STATUSES = ["Pending", "In Transit", "Delivered", "Cancelled"];

  let cache = [];

  refreshBtn.addEventListener("click", load);
  search.addEventListener("input", render);
  statusFilter.addEventListener("change", render);

  load();

  async function load() {
    tbody.innerHTML = `<tr><td class="empty" colspan="9">Loading...</td></tr>`;
    try {
      const resp = await fetch("/api/deliveries");
      if (!resp.ok) throw new Error("Failed to load");
      const { deliveries } = await resp.json();
      cache = deliveries || [];
      render();
    } catch (err) {
      console.error(err);
      tbody.innerHTML = `<tr><td class="empty" colspan="9" style="color:var(--danger);">${escapeHtml(err.message)}</td></tr>`;
    }
  }

  function render() {
    const q = search.value.trim().toLowerCase();
    const sf = statusFilter.value;
    const rows = cache.filter((d) => {
      if (sf && String(d.status) !== sf) return false;
      if (!q) return true;
      const hay = [d.code, d.name, d.phone, d.product, d.pickup, d.destination, d.notes]
        .map((v) => String(v || "").toLowerCase())
        .join(" ");
      return hay.includes(q);
    });

    if (!rows.length) {
      tbody.innerHTML = `<tr><td class="empty" colspan="9">No delivery requests yet.</td></tr>`;
      return;
    }

    tbody.innerHTML = rows.map((d) => {
      const pillClass = statusPillClass(d.status);
      const options = STATUSES.map(
        (s) => `<option value="${s}" ${s === d.status ? "selected" : ""}>${s}</option>`
      ).join("");
      return `
        <tr data-code="${escapeAttr(d.code)}">
          <td class="code-cell">${escapeHtml(d.code)}</td>
          <td><span class="${pillClass}">${escapeHtml(d.status)}</span></td>
          <td>
            <div style="font-weight:600;">${escapeHtml(d.name)}</div>
            <div style="color:var(--text-soft); font-size:12.5px;">${escapeHtml(d.phone || "")}</div>
          </td>
          <td>${escapeHtml(d.product)}${d.weight ? ` <span style="color:var(--text-soft);">(${escapeHtml(d.weight)} kg)</span>` : ""}</td>
          <td>${escapeHtml(d.pickup)}</td>
          <td>${escapeHtml(d.destination)}</td>
          <td>${escapeHtml(d.dueDate)}</td>
          <td>${escapeHtml(formatDateTime(d.createdAt))}</td>
          <td>
            <select class="search status-select" style="min-width:130px; padding:6px 8px;">
              ${options}
            </select>
          </td>
        </tr>`;
    }).join("");

    // Wire up status changes.
    tbody.querySelectorAll("tr").forEach((tr) => {
      const code = tr.getAttribute("data-code");
      const select = tr.querySelector(".status-select");
      select.addEventListener("change", async () => {
        const status = select.value;
        select.disabled = true;
        try {
          const resp = await fetch(`/api/deliveries/${encodeURIComponent(code)}/status`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ status }),
          });
          if (!resp.ok) {
            const body = await resp.json().catch(() => ({}));
            throw new Error(body.error || "Failed to update");
          }
          // Update local cache + pill colour
          const item = cache.find((x) => x.code === code);
          if (item) item.status = status;
          const pill = tr.querySelector(".pill");
          pill.className = statusPillClass(status);
          pill.textContent = status;
          toast(`Updated ${code} -> ${status}`, "success");
        } catch (err) {
          console.error(err);
          toast(err.message || "Update failed", "error");
        } finally {
          select.disabled = false;
        }
      });
    });
  }

  function escapeHtml(s) {
    return String(s ?? "").replace(/[&<>"']/g, (c) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
    }[c]));
  }
  function escapeAttr(s) { return escapeHtml(s); }
});
