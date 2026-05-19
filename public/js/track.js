/* SwiftShip - track a delivery by code */

document.addEventListener("DOMContentLoaded", () => {
  const form = document.getElementById("trackForm");
  const input = document.getElementById("code");
  const result = document.getElementById("result");

  // If a ?code=... query param is present, run the lookup automatically.
  const params = new URLSearchParams(window.location.search);
  const initialCode = params.get("code");
  if (initialCode) {
    input.value = initialCode.trim();
    lookup(initialCode.trim());
  }

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const code = input.value.trim();
    if (!code) return;
    // Update URL so the result is shareable.
    const url = new URL(window.location.href);
    url.searchParams.set("code", code);
    window.history.replaceState({}, "", url);
    lookup(code);
  });

  async function lookup(code) {
    result.innerHTML = `<p class="muted" style="margin-top:18px;">Looking up <strong>${escapeHtml(code)}</strong>...</p>`;
    try {
      const resp = await fetch(`/api/deliveries/${encodeURIComponent(code)}`);
      if (resp.status === 404) {
        result.innerHTML = `
          <div class="receipt" style="margin-top:18px;">
            <h3 style="margin:0 0 6px;">No delivery found</h3>
            <p class="muted" style="margin:0;">
              We couldn't find a delivery with code <strong>${escapeHtml(code)}</strong>.
              Please double-check the code and try again.
            </p>
          </div>`;
        return;
      }
      if (!resp.ok) {
        const body = await resp.json().catch(() => ({}));
        throw new Error(body.error || "Failed to look up delivery");
      }
      const { delivery: d } = await resp.json();
      const pillClass = statusPillClass(d.status);

      result.innerHTML = `
        <div class="receipt">
          <div class="receipt-head">
            <div>
              <div style="font-size:13px; color:var(--text-soft); text-transform:uppercase; letter-spacing:.5px;">Tracking code</div>
              <div class="code-display">${escapeHtml(d.code)}</div>
            </div>
            <span class="${pillClass}">${escapeHtml(d.status)}</span>
          </div>
          <dl class="kv">
            <dt>Sender</dt><dd>${escapeHtml(d.name)}</dd>
            <dt>Phone</dt><dd>${escapeHtml(d.phone || "-")}</dd>
            <dt>Product</dt><dd>${escapeHtml(d.product)}${d.weight ? ` (${escapeHtml(d.weight)} kg)` : ""}</dd>
            <dt>Pickup</dt><dd>${escapeHtml(d.pickup)}</dd>
            <dt>Receiving location</dt><dd>${escapeHtml(d.destination)}</dd>
            <dt>Due date</dt><dd>${escapeHtml(d.dueDate)}</dd>
            <dt>Notes</dt><dd>${escapeHtml(d.notes || "-")}</dd>
            <dt>Submitted at</dt><dd>${escapeHtml(formatDateTime(d.createdAt))}</dd>
          </dl>
        </div>`;
    } catch (err) {
      console.error(err);
      result.innerHTML =
        `<p style="margin-top:18px; color:var(--danger);">${escapeHtml(err.message || "Something went wrong")}</p>`;
    }
  }

  function escapeHtml(s) {
    return String(s ?? "").replace(/[&<>"']/g, (c) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
    }[c]));
  }
});
