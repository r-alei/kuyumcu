# Jewellery Store Management

Point of sale and pre-accounting for jewellery shops, where stock, debts and profit are measured in fine gold as well as in currency. One TypeScript codebase runs in the browser, as a Windows desktop app and on Android and iOS.

[Türkçe README](README.tr.md)

![Reports with sample data](docs/reports.png)

## Why it is not a regular POS

A jeweller's stock changes value all day, customers pay partly with scrap gold, and a supplier may be owed grams instead of money. Every sale therefore has to balance in both fine gold and currency.

## Features

- **Counter sales** by barcode, with split payments and scrap gold trade-in
- **Live gold and currency prices**, with manual rates and a closed-market mode
- **Customer and supplier ledgers** in multiple units
- **Cash, bank and card accounts**, income and expenses, end-of-day closing
- **Stock** with labels, partial lots, stock counts and phone camera scanning
- **Reports** for assets, gold position, profit and cost
- **Roles, audit log, backup and restore**

![Product list with sample data](docs/products.png)

## Engineering notes

- Money and gold weights use decimal arithmetic (Decimal.js), not floating point.
- Business operations run in SQLite transactions, with invariants enforced by the database as well as the application.
- Pricing and accounting rules live in `src/shared`, so the interface previews the same calculation the server records.
- The API listens only on the local machine by default. LAN access requires TLS.

## Stack

TypeScript, React, Vite, Fastify, SQLite (`node:sqlite`), Electron, Capacitor, Vitest.

## Run locally

```bash
cd uygulama
npm ci
npm run ilk-yonetici -- admin <password>   # first admin, 12+ characters
npm run demo:doldur                        # optional sample data
npm run dev                                # http://localhost:5173
```

## Tests

```bash
cd uygulama
npm test
npm run typecheck
```

The suite has more than 500 tests. One of them compiles Java, so `java` and `javac` must be the same version.

## Layout

| Path | Contents |
| --- | --- |
| `uygulama/src/shared` | Calculation and contract layer |
| `uygulama/src/server` | API, database, prices, identity |
| `uygulama/src/web` | React interface |
| `uygulama/electron`, `android`, `ios` | Desktop and mobile shells |
| `uygulama/tests` | Unit and integration tests |

The interface, code identifiers and internal notes are in Turkish.
