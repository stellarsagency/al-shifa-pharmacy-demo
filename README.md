# Al-Shifa Pharmacy — Management Demo

A standalone pharmacy management demo with a premium React + Tailwind frontend and a Django REST backend.

## Features

- Medicine catalogue with company, category, sub-category, pack and price tiers
- Batch and expiry stock tracking with FEFO batch selection
- Point of sale with retail / technician / wholesale rates
- A4 and 80mm thermal invoice preview
- Customer and vendor ledgers, khata payments
- Purchases with batch and expiry intake
- Sales, profit, stock, expiry and party-balance reports
- Token-based demo login

## Stack

**Frontend:** React 19 · Vite · Tailwind CSS · Framer Motion · TanStack Query · Recharts · Lucide
**Backend:** Django 5.2 · Django REST Framework · SQLite

## Quick start

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe manage.py migrate
.\.venv\Scripts\python.exe manage.py seed_pharmacy
.\.venv\Scripts\python.exe manage.py runserver 127.0.0.1:8000
```

Open **http://127.0.0.1:8000/** — it redirects to `/pharmacy/`.

The built frontend is included in `static/pharmacy/`, so Node is not required to run the demo.

### Demo login

| Role | Username | Password |
|---|---|---|
| Owner / Pharmacist | `owner` | `owner123` |
| Cashier | `cashier` | `cashier123` |

### Frontend development

```powershell
cd pharmacy\frontend
npm.cmd install
npm.cmd run dev
```

Open `http://127.0.0.1:5173/` — Vite proxies `/api` and `/static` to Django on port 8000.

### Rebuild frontend

```powershell
cd pharmacy\frontend
npm.cmd run build
```

Output goes to `static/pharmacy/`.

## Reset demo data

```powershell
.\.venv\Scripts\python.exe manage.py seed_pharmacy
```

This rebuilds the catalogue, batches, parties, purchases, 30 days of invoices and demo login accounts.

## Full documentation

See [`pharmacy/README.md`](pharmacy/README.md) for the walkthrough, API reference and data model.
