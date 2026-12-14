# Al-Shifa Pharmacy — Demo Workspace

A complete pharmacy management demo: catalogue, batch/expiry inventory, counter billing, technician pricing, khata, purchases and owner reports.

**Stack:** React 19 · Vite · Tailwind CSS · Framer Motion · Recharts · Lucide icons · Django REST Framework · SQLite

---

## Quick start

From the project root:

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe manage.py migrate
.\.venv\Scripts\python.exe manage.py seed_pharmacy
.\.venv\Scripts\python.exe manage.py runserver 127.0.0.1:8000
```

Open **http://127.0.0.1:8000/pharmacy/**

Demo photography uses free-to-use stock images from Unsplash and Pexels (`static/pharmacy-img/`).

### Demo login

| Role | Username | Password |
|---|---|---|
| Owner / Pharmacist | `owner` | `owner123` |
| Cashier | `cashier` | `cashier123` |

Both accounts are created by `seed_pharmacy`. The login page also has one-click buttons to fill each demo account. Logout is available at the bottom of the sidebar and in the top bar.

The production frontend build is included in `static/pharmacy/`, so no npm build is required to run the demo.

### Frontend development (optional)

```powershell
cd pharmacy\frontend
npm.cmd install
npm.cmd run dev
```

Open **http://127.0.0.1:5173/** — Vite proxies `/api` to Django on port 8000.

### Rebuild after frontend changes

```powershell
cd pharmacy\frontend
npm.cmd run build
```

Output goes to `static/pharmacy/` and is served by Django at `/pharmacy/`.

---

## Demo walkthrough (8–12 minutes)

1. **Dashboard** — today's sales, 7-day chart, receivables, payables, low stock, near-expiry and expired alerts.
2. **Medicines** — search by name/salt/barcode; open a medicine to show company → category → sub-category → pack, plus retail / technician / wholesale prices.
3. **Stock & Batches** — filter near-expiry / expired / healthy; show batch-level quantity and FEFO ordering; adjust a batch with a reason.
4. **New Sale (POS)** — add a medicine; the earliest valid batch is selected automatically. Switch the customer to a **technician** and show the price change live. Choose Cash / Card / Easypaisa / JazzCash / **Credit**, then save.
5. **Invoice** — A4 and 80mm thermal preview, batch/expiry on each line, GST, paid/change/udhaar, print button.
6. **Customers** — open the ledger modal, show invoice and payment entries with a running balance, then receive a payment.
7. **Vendors** — purchase history and payable ledger; record a vendor payment.
8. **Purchases** — create a purchase with batch number, expiry and cost; stock updates immediately.
9. **Reports** — switch between 7/30/90 days; product, customer, stock, expiry, receivables and payables tabs.
10. **Settings** — store identity, invoice prefix, GST rate, and **Reset demo data**.

Suggested seeded demo data: 30 medicines, 8 companies, 60 batches, 8 customers, 3 vendors, 3 technicians, 3 staff, 4 purchases, 60 invoices over 30 days.

---

## What is included

| Area | Details |
|---|---|
| Catalogue | Company, category, sub-category, medicine, salt/generic, strength, pack, barcode, rack, Rx flag |
| Pricing | Retail, technician and wholesale tiers; customer-specific tier; price snapshot on every invoice line |
| Inventory | Batch number, expiry, cost, quantity, low-stock reorder level, FEFO selection, expired-sale guard |
| Purchases | Vendor invoice, multiple lines, batch/expiry/cost capture, paid/balance, auto stock-in |
| Sales / POS | Barcode/name search, auto batch, quantity stepper, discount, GST, five payment methods, credit sales |
| Invoices | A4 and 80mm thermal layouts, print-ready CSS, batch + expiry on lines, khata balance |
| Parties | Customers, vendors, technicians, staff; ledgers; receive/pay payments |
| Reports | Revenue, profit, average invoice, tax, product/category/customer performance, stock value, expiry, receivables, payables |
| Settings | Store header details, tax rate, invoice prefix, footer note, demo reset |

### Deliberately out of scope for this demo

Returns/exchanges, quotations, FBR POS integration, payroll/attendance, multi-branch, real authentication, online ordering, CCTV installation jobs and warranty tracking. The catalogue and party models are designed so the same engine can power the electronics/CCTV business later.

---

## Reset the demo

From the UI: **Settings → Reset demo data** (enabled while `DEBUG=True`, or set `PHARMACY_ALLOW_RESET=1`).

From the CLI:

```powershell
.\.venv\Scripts\python.exe manage.py seed_pharmacy
```

The reset rebuilds catalogue, batches, parties, purchases and 30 days of invoices with dates relative to today.

---

## API

Base URL: `/api/pharmacy/`

| Endpoint | Purpose |
|---|---|
| `GET dashboard/` | KPI cards, 7-day series, alerts, top products, recent invoices |
| `GET meta/` | Companies, categories with sub-categories, tiers, payment methods, units |
| `GET/POST products/` | Catalogue list/create; supports search, company, category, low_stock |
| `GET/POST companies/`, `categories/`, `subcategories/` | Catalogue structure |
| `GET batches/` | Batch list; filters `expiry=near|expired|ok`, `in_stock`, `product`, `search` |
| `POST stock-adjust/` | Manual batch adjustment with movement record |
| `GET/POST purchases/` | Purchase register / receive stock |
| `GET/POST sales/` | Invoice register / create sale |
| `GET/POST parties/` | Customers, vendors, technicians, staff |
| `GET parties/<id>/ledger/` | Running ledger and balance |
| `GET/POST payments/` | Receive/pay against a party |
| `GET reports/?days=30` | Full report payload |
| `GET/PATCH settings/` | Store configuration |
| `POST demo/reset/` | Re-seed demo data |

The API uses DRF token authentication. `POST auth/login/` returns a token which the SPA stores and sends as `Authorization: Token <key>`. Logout deletes the token. All pharmacy endpoints require a valid token.

### Auth endpoints

| Endpoint | Purpose |
|---|---|
| `POST auth/login/` | `{username, password}` → `{token, user}` |
| `GET auth/me/` | Current user for session restore |
| `POST auth/logout/` | Delete the current token |

---

## Data model

`Company → Category → SubCategory → Product → Batch`

`Party` (customer / vendor / technician / staff) · `Sale → SaleItem` · `Purchase → PurchaseItem` · `Payment` · `StockMovement` · `StoreSetting`

Business rules:

- A sale line always references a specific batch; expired batches cannot be sold.
- Invoice totals and cost snapshots are stored per line for accurate profit reporting.
- Customer/technician/wholesale rates are resolved at billing time from the party tier.
- Customer and vendor balances are derived from invoices and payments (no editable balance field).
- Purchase intake creates or tops up the matching `(product, batch_no, expiry)` batch.

---

## Key files

```
pharmacy/
  models.py                 # Catalogue, parties, sales, purchases, ledger primitives
  services.py               # create_sale / create_purchase / balances / ledger
  views.py                  # Dashboard, reports, CRUD API, SPA shell
  serializers.py            # API payloads
  urls.py                   # /api/pharmacy/*
  management/commands/seed_pharmacy.py
  templates/pharmacy/       # SPA shell
  frontend/                 # React + Vite + Tailwind app
static/pharmacy/            # Built frontend served by Django
```
