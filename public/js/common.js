/* SwiftShip - shared frontend helpers */

/** Map a status string to a CSS pill class. */
function statusPillClass(status) {
  const s = (status || "").toLowerCase();
  if (s === "pending") return "pill pill-pending";
  if (s === "in transit") return "pill pill-transit";
  if (s === "delivered") return "pill pill-delivered";
  if (s === "cancelled") return "pill pill-cancelled";
  return "pill pill-pending";
}

/** Show a toast message. */
function toast(message, kind = "info") {
  let region = document.querySelector(".toast-region");
  if (!region) {
    region = document.createElement("div");
    region.className = "toast-region";
    document.body.appendChild(region);
  }
  const el = document.createElement("div");
  el.className = `toast ${kind}`;
  el.textContent = message;
  region.appendChild(el);
  setTimeout(() => {
    el.style.opacity = "0";
    el.style.transform = "translateY(10px)";
    el.style.transition = "all .25s ease";
    setTimeout(() => el.remove(), 250);
  }, 3200);
}

/** Format an ISO date string to a friendlier display value. */
function formatDateTime(iso) {
  if (!iso) return "-";
  const d = new Date(iso);
  if (isNaN(d.getTime())) return iso;
  return d.toLocaleString();
}

/** Highlight the current nav link based on the current path. */
(function markActiveNav() {
  document.addEventListener("DOMContentLoaded", () => {
    const path = window.location.pathname.replace(/\/+$/, "") || "/";
    document.querySelectorAll(".nav-links a").forEach((a) => {
      const href = a.getAttribute("href");
      if (!href) return;
      const norm = href.replace(/\/+$/, "") || "/";
      if (norm === path) a.classList.add("active");
    });
  });
})();
