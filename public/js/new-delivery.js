/* SwiftShip - new delivery form handling */

document.addEventListener("DOMContentLoaded", () => {
  const form = document.getElementById("deliveryForm");
  const submitBtn = document.getElementById("submitBtn");
  const receipt = document.getElementById("receipt");

  // Default the due date to tomorrow as a sensible starting value.
  const dueInput = document.getElementById("dueDate");
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  dueInput.min = new Date().toISOString().slice(0, 10);
  dueInput.value = tomorrow.toISOString().slice(0, 10);

  form.addEventListener("submit", async (e) => {
    e.preventDefault();

    const data = {
      name: document.getElementById("name").value.trim(),
      phone: document.getElementById("phone").value.trim(),
      product: document.getElementById("product").value.trim(),
      weight: document.getElementById("weight").value.trim(),
      pickup: document.getElementById("pickup").value.trim(),
      destination: document.getElementById("destination").value.trim(),
      dueDate: document.getElementById("dueDate").value.trim(),
      notes: document.getElementById("notes").value.trim(),
    };

    // Minimal client-side check (server validates too).
    const missing = ["name", "product", "pickup", "destination", "dueDate"]
      .filter((k) => !data[k]);
    if (missing.length) {
      toast(`Please fill: ${missing.join(", ")}`, "error");
      return;
    }

    submitBtn.disabled = true;
    submitBtn.textContent = "Submitting...";

    try {
      const resp = await fetch("/api/deliveries", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      const body = await resp.json();
      if (!resp.ok) {
        throw new Error(body.error || "Failed to submit");
      }

      const d = body.delivery;
      // Fill receipt
      document.getElementById("rCode").textContent = d.code;
      document.getElementById("rStatus").textContent = d.status;
      document.getElementById("rName").textContent = d.name;
      document.getElementById("rPhone").textContent = d.phone || "-";
      document.getElementById("rProduct").textContent =
        d.weight ? `${d.product} (${d.weight} kg)` : d.product;
      document.getElementById("rPickup").textContent = d.pickup;
      document.getElementById("rDest").textContent = d.destination;
      document.getElementById("rDue").textContent = d.dueDate;
      document.getElementById("rNotes").textContent = d.notes || "-";
      document.getElementById("rTrackLink").href =
        `/track.html?code=${encodeURIComponent(d.code)}`;

      form.hidden = true;
      receipt.hidden = false;
      receipt.scrollIntoView({ behavior: "smooth", block: "start" });
      toast("Delivery request submitted!", "success");
    } catch (err) {
      console.error(err);
      toast(err.message || "Something went wrong", "error");
      submitBtn.disabled = false;
      submitBtn.textContent = "Submit request";
    }
  });
});
