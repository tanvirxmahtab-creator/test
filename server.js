/**
 * SwiftShip - Delivery Request Management Server
 *
 * A FedEx-like delivery website backend that:
 *  - Accepts new delivery requests through a REST API
 *  - Persists every request to an Excel spreadsheet (data/deliveries.xlsx)
 *  - Generates a unique delivery code (tracking number) per request
 *  - Lets you fetch a single delivery (for tracking) or all deliveries (admin)
 *  - Lets you update the status of a delivery (Pending / In Transit / Delivered / Cancelled)
 */

const path = require("path");
const fs = require("fs");
const express = require("express");
const cors = require("cors");
const ExcelJS = require("exceljs");

const app = express();
const PORT = process.env.PORT || 3000;

// ---- Paths ----
const DATA_DIR = path.join(__dirname, "data");
const EXCEL_PATH = path.join(DATA_DIR, "deliveries.xlsx");
const PUBLIC_DIR = path.join(__dirname, "public");

// Make sure data directory exists.
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

// ---- Middleware ----
app.use(cors());
app.use(express.json({ limit: "1mb" }));
app.use(express.static(PUBLIC_DIR));

// ----------------------------------------------------------------------------
//  Excel helpers
// ----------------------------------------------------------------------------

const SHEET_NAME = "Deliveries";
const COLUMNS = [
  { header: "Delivery Code", key: "code", width: 18 },
  { header: "Status", key: "status", width: 14 },
  { header: "Customer Name", key: "name", width: 22 },
  { header: "Phone", key: "phone", width: 18 },
  { header: "Product", key: "product", width: 28 },
  { header: "Weight (kg)", key: "weight", width: 12 },
  { header: "Pickup Location", key: "pickup", width: 32 },
  { header: "Receiving Location", key: "destination", width: 32 },
  { header: "Due Date", key: "dueDate", width: 14 },
  { header: "Notes", key: "notes", width: 30 },
  { header: "Created At", key: "createdAt", width: 22 },
];

/**
 * Load the workbook from disk, or create a new one with headers if missing.
 */
async function loadWorkbook() {
  const workbook = new ExcelJS.Workbook();

  if (fs.existsSync(EXCEL_PATH)) {
    await workbook.xlsx.readFile(EXCEL_PATH);
    let sheet = workbook.getWorksheet(SHEET_NAME);
    if (!sheet) {
      sheet = workbook.addWorksheet(SHEET_NAME);
      sheet.columns = COLUMNS;
    } else {
      // ExcelJS does not persist column `key` mappings when writing the
      // workbook, so on subsequent reads sheet.columns has undefined keys.
      // That causes sheet.addRow({code, status, ...}) to silently no-op.
      // Re-attach keys (and widths) so addRow-by-object keeps working.
      const firstKey = sheet.columns && sheet.columns[0] && sheet.columns[0].key;
      if (!firstKey) {
        COLUMNS.forEach((col, i) => {
          const c = sheet.getColumn(i + 1);
          c.key = col.key;
          if (col.width) c.width = col.width;
        });
      }
    }
    return workbook;
  }

  const sheet = workbook.addWorksheet(SHEET_NAME);
  sheet.columns = COLUMNS;
  // Style the header row a little.
  sheet.getRow(1).font = { bold: true, color: { argb: "FFFFFFFF" } };
  sheet.getRow(1).fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FF4D148C" }, // FedEx-ish purple
  };
  await workbook.xlsx.writeFile(EXCEL_PATH);
  return workbook;
}

async function saveWorkbook(workbook) {
  await workbook.xlsx.writeFile(EXCEL_PATH);
}

/**
 * Read every delivery row out of the spreadsheet.
 */
async function readAllDeliveries() {
  const workbook = await loadWorkbook();
  const sheet = workbook.getWorksheet(SHEET_NAME);
  const rows = [];

  sheet.eachRow({ includeEmpty: false }, (row, rowNumber) => {
    if (rowNumber === 1) return; // header
    const values = row.values; // 1-indexed
    rows.push({
      code: values[1] ?? "",
      status: values[2] ?? "",
      name: values[3] ?? "",
      phone: values[4] ?? "",
      product: values[5] ?? "",
      weight: values[6] ?? "",
      pickup: values[7] ?? "",
      destination: values[8] ?? "",
      dueDate: values[9] ?? "",
      notes: values[10] ?? "",
      createdAt: values[11] ?? "",
    });
  });

  return rows;
}

/**
 * Generate a unique-ish delivery tracking code, e.g. "SS-7F3K9A2".
 */
function generateDeliveryCode() {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // no confusing chars
  let code = "";
  for (let i = 0; i < 7; i++) {
    code += alphabet[Math.floor(Math.random() * alphabet.length)];
  }
  return `SS-${code}`;
}

// ----------------------------------------------------------------------------
//  API routes
// ----------------------------------------------------------------------------

/**
 * POST /api/deliveries
 * Create a new delivery request and append it to the Excel sheet.
 */
app.post("/api/deliveries", async (req, res) => {
  try {
    const {
      name,
      phone,
      product,
      weight,
      pickup,
      destination,
      dueDate,
      notes,
    } = req.body || {};

    // Required fields
    const required = { name, product, pickup, destination, dueDate };
    const missing = Object.entries(required)
      .filter(([, v]) => !v || String(v).trim() === "")
      .map(([k]) => k);
    if (missing.length) {
      return res
        .status(400)
        .json({ error: `Missing required fields: ${missing.join(", ")}` });
    }

    const workbook = await loadWorkbook();
    const sheet = workbook.getWorksheet(SHEET_NAME);

    // Ensure code is unique within this sheet.
    const existingCodes = new Set();
    sheet.eachRow({ includeEmpty: false }, (row, rowNumber) => {
      if (rowNumber === 1) return;
      existingCodes.add(String(row.getCell(1).value || ""));
    });

    let code = generateDeliveryCode();
    while (existingCodes.has(code)) {
      code = generateDeliveryCode();
    }

    const delivery = {
      code,
      status: "Pending",
      name: String(name).trim(),
      phone: phone ? String(phone).trim() : "",
      product: String(product).trim(),
      weight: weight ? String(weight).trim() : "",
      pickup: String(pickup).trim(),
      destination: String(destination).trim(),
      dueDate: String(dueDate).trim(),
      notes: notes ? String(notes).trim() : "",
      createdAt: new Date().toISOString(),
    };

    sheet.addRow(delivery);
    await saveWorkbook(workbook);

    return res.status(201).json({ ok: true, delivery });
  } catch (err) {
    console.error("Error creating delivery:", err);
    return res.status(500).json({ error: "Failed to create delivery" });
  }
});

/**
 * GET /api/deliveries
 * Return all delivery requests (for the admin dashboard).
 */
app.get("/api/deliveries", async (_req, res) => {
  try {
    const rows = await readAllDeliveries();
    // Most recent first.
    rows.sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
    return res.json({ ok: true, deliveries: rows });
  } catch (err) {
    console.error("Error reading deliveries:", err);
    return res.status(500).json({ error: "Failed to load deliveries" });
  }
});

/**
 * GET /api/deliveries/:code
 * Look up a single delivery by its tracking code.
 */
app.get("/api/deliveries/:code", async (req, res) => {
  try {
    const code = String(req.params.code || "").toUpperCase().trim();
    const rows = await readAllDeliveries();
    const found = rows.find((r) => String(r.code).toUpperCase() === code);
    if (!found) {
      return res.status(404).json({ error: "Delivery not found" });
    }
    return res.json({ ok: true, delivery: found });
  } catch (err) {
    console.error("Error fetching delivery:", err);
    return res.status(500).json({ error: "Failed to fetch delivery" });
  }
});

/**
 * PATCH /api/deliveries/:code/status
 * Update the status of a delivery (used by the admin page).
 */
app.patch("/api/deliveries/:code/status", async (req, res) => {
  try {
    const allowed = ["Pending", "In Transit", "Delivered", "Cancelled"];
    const { status } = req.body || {};
    if (!allowed.includes(status)) {
      return res
        .status(400)
        .json({ error: `Status must be one of: ${allowed.join(", ")}` });
    }

    const code = String(req.params.code || "").toUpperCase().trim();
    const workbook = await loadWorkbook();
    const sheet = workbook.getWorksheet(SHEET_NAME);

    let updated = false;
    sheet.eachRow({ includeEmpty: false }, (row, rowNumber) => {
      if (rowNumber === 1) return;
      const rowCode = String(row.getCell(1).value || "").toUpperCase();
      if (rowCode === code) {
        row.getCell(2).value = status;
        row.commit();
        updated = true;
      }
    });

    if (!updated) {
      return res.status(404).json({ error: "Delivery not found" });
    }

    await saveWorkbook(workbook);
    return res.json({ ok: true });
  } catch (err) {
    console.error("Error updating delivery:", err);
    return res.status(500).json({ error: "Failed to update delivery" });
  }
});

/**
 * GET /api/export
 * Download the full Excel sheet (for the admin to use as a "spreadsheet of orders").
 */
app.get("/api/export", async (_req, res) => {
  try {
    // Make sure the file exists (creates empty sheet if needed).
    await loadWorkbook();
    res.download(EXCEL_PATH, "deliveries.xlsx");
  } catch (err) {
    console.error("Error exporting:", err);
    res.status(500).json({ error: "Failed to export deliveries" });
  }
});

// ---- Fallback to index.html for unknown non-API routes (so deep links work) ----
app.get(/^\/(?!api).*/, (req, res, next) => {
  const candidate = path.join(PUBLIC_DIR, req.path);
  if (req.path !== "/" && fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
    return res.sendFile(candidate);
  }
  return res.sendFile(path.join(PUBLIC_DIR, "index.html"));
});

// ---- Boot ----
app.listen(PORT, () => {
  console.log(`SwiftShip server running on http://localhost:${PORT}`);
  console.log(`Excel sheet: ${EXCEL_PATH}`);
});
