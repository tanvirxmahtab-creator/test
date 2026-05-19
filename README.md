# SwiftShip - FedEx-like Delivery Website

A clean, minimal delivery-request web app inspired by FedEx. Customers
can submit delivery requests through a simple form, instantly receive a
unique tracking code, and look it up later. Every request is also written
to an Excel spreadsheet so the operator (you) can review and process them.

## Features

- **Modern landing page** with hero, feature highlights and quick tracking.
- **New delivery form** capturing sender, phone, product, weight, pickup
  location, receiving location, due date and notes.
- **Tracking page** that looks up a delivery by its code (`SS-XXXXXXX`).
- **Admin dashboard** listing every request with search, status filter,
  inline status updates (Pending / In Transit / Delivered / Cancelled),
  and a one-click "Download Excel" button.
- **Excel-backed storage** at `data/deliveries.xlsx` (auto-created),
  containing every delivery request ever submitted.

## Tech stack

- Node.js + Express (backend / static hosting)
- ExcelJS (`exceljs`) for Excel persistence
- Vanilla HTML / CSS / JavaScript (no build step)

## Run it locally

```bash
npm install
npm start
```

Then open <http://localhost:3000>.

The server creates `data/deliveries.xlsx` automatically the first time a
delivery is submitted (or when the admin page first loads).

## Pages

| Path | What it does |
| --- | --- |
| `/` | Landing page with quick-track and links to other pages |
| `/new-delivery.html` | Form to submit a new delivery request |
| `/track.html` | Look up a delivery by tracking code |
| `/admin.html` | Operator dashboard: view all requests, change status, download the Excel sheet |

## REST API

| Method | Path | Body | Description |
| --- | --- | --- | --- |
| `POST` | `/api/deliveries` | `{ name, phone?, product, weight?, pickup, destination, dueDate, notes? }` | Create a new delivery; returns `{ delivery: { code, status: "Pending", ... } }` |
| `GET`  | `/api/deliveries` | - | List all deliveries (most recent first) |
| `GET`  | `/api/deliveries/:code` | - | Look up a single delivery |
| `PATCH` | `/api/deliveries/:code/status` | `{ status: "Pending" | "In Transit" | "Delivered" | "Cancelled" }` | Update status |
| `GET`  | `/api/export` | - | Download the full Excel sheet |

## Excel sheet layout

Stored at `data/deliveries.xlsx`, sheet `Deliveries`:

| Delivery Code | Status | Customer Name | Phone | Product | Weight (kg) | Pickup Location | Receiving Location | Due Date | Notes | Created At |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |

## Notes for production

- This is a single-process app using a flat Excel file as the data store -
  great for prototyping and small operations, but for higher volume you'd
  want to swap the storage layer for a real database (e.g. SQLite, Postgres).
- The admin page is currently unauthenticated. Add basic auth or a login
  flow before exposing it publicly.
