# BizPilot

Inventory and business manager for small shops, wholesalers and distributors. A desktop app for
macOS (Windows later). English and Urdu.

**Built so far**

- Phase 1: registration, email verification, sign-in, password reset, business setup, roles and
  permissions, tenant isolation, light/dark mode.
- Phase 2: products with variants, SKU, barcode, category, brand, unit and image; stock in, stock out
  and stock count; stock history; low and out of stock; weighted average cost; Excel/CSV import and
  export; dashboard stock figures.
- Phase 3: suppliers with opening balance and account statement; purchase orders; receiving goods
  with the supplier's bill (stock, average cost and amount owed change in one transaction); returns;
  cash or bank payments, which can be voided; a double-entry journal behind all of these.

- Phase 4: POS with barcode or name search (F2 search, F9 save), customers, udhaar khata with an
  optional limit, part payments, WhatsApp reminder, 80mm receipt, returns. A cashier cannot change
  prices, discount or tax, return goods or void money.
- Phase 5 (partly): expenses, profit and loss, money in and out, best sellers, stock not selling,
  print or save as PDF.
- Desktop backup: a full copy on every quit, the last 7 days kept, restore from the Backup menu.

**Not built yet:** batch and expiry tracking, pack-to-unit conversions, discount and tax on supplier
bills, Excel export of reports, stock transfers and staff invites (Phase 8), notifications, AI
assistant, licensing and billing, Windows build. Opening stock and manual stock changes are not
posted to the journal yet, so they do not appear in profit and loss.

## Prerequisites

- Node.js 24 (`nvm use` reads `.nvmrc`)
- PostgreSQL 17 comes with `npm --prefix desktop install`; `npm run db:start` runs it (Intel Mac).
  Any other PostgreSQL 17 on port 5432 works too.

## Setup

```bash
npm install
npm --prefix desktop install
npm run db:start
cp .env.example .env    # then fill in passwords, BETTER_AUTH_SECRET, SEED_PASSWORD
npm run db:setup        # creates roles and the bizpilot and bizpilot_test databases
npm run db:migrate
npm run seed            # optional demo business
npm run dev             # http://localhost:3000
```

`npm run seed` creates `owner@demo.test` and `cashier@demo.test`, both with `SEED_PASSWORD`.

## Try inventory

1. Sign in as `owner@demo.test`, open **Inventory**.
2. **Add product**, set opening and minimum stock.
3. Use the swap button on a row to stock in, stock out or enter a counted quantity.
4. **Stock history** shows every change with who made it.
5. **Import** > download the template, fill it, upload. One bad row saves nothing.
6. Sign in as `cashier@demo.test`: products are visible, cost prices and changes are not.

## Try purchasing

1. Suppliers: add a supplier (and what you already owe them, if anything).
2. Purchases: "New bill" receives goods directly. "New order" records an order first; open it and
   press "Receive goods" when the goods arrive, fully or in part.
3. Open a bill to return goods. Open a supplier to pay them or see the statement.

## Try selling

1. Sales & POS: scan a barcode or type a name and press Enter.
2. Leave "Cash received" empty for full payment. Type less to give udhaar (choose a customer).
3. Customers: see each khata, receive money, or send a WhatsApp reminder. The reminder only opens
   WhatsApp with the message typed; you press send.

## Environment variables

Documented in [.env.example](.env.example). With `EMAIL_TRANSPORT=outbox`, verification and reset
links are printed in the server terminal and saved in `.data/outbox`. For real mail set
`EMAIL_TRANSPORT=resend`, `RESEND_API_KEY` and a verified `EMAIL_FROM` (not yet tested with Resend).

## Desktop app (macOS, Intel)

```bash
npm install
npm --prefix desktop install
npm run desktop:build        # creates desktop/dist/BizPilot-0.1.0.dmg
```

**Install:** open the `.dmg` and drag BizPilot onto Applications.
**Open:** Launchpad or Spotlight (Cmd+Space, type "BizPilot"). The first start takes a few seconds.
**Quit:** Cmd+Q. No Terminal, browser or separate database is needed.

The app carries its own PostgreSQL and server, listening only on this computer. All data is in
`~/Library/Application Support/bizpilot-desktop`.

**Backups:** quitting the app copies everything to `Documents/BizPilot Backups/<date>` (last 7 days).
To go back, use **Backup > Restore a backup…**. The copy holds your business data and the app's
database passwords, so keep it private. It is on the same computer: also copy it to a USB drive now
and then. Updating the app keeps the data and applies new migrations.

Differences from web mode: no email is sent, so there is no email verification and **no password
reset**. Keep the password safe.

**Not done yet:** Apple signing and notarisation (on another Mac, right-click the app and choose Open,
or allow it in System Settings > Privacy & Security), Apple Silicon and Windows builds.

## Checks

```bash
npm run lint
npm run typecheck
npm test                  # unit
npm run test:integration  # needs PostgreSQL; uses bizpilot_test
npm run test:e2e          # needs Google Chrome; builds and runs on port 3100
npm run test:desktop      # after desktop:build; drives the real app with a throwaway data folder
```

## Database

Change `src/db/schema.ts`, then `npm run db:generate` and `npm run db:migrate`.
**Every new table with `organization_id` needs a row-level security policy** in a migration, and all
access goes through `withTenant()`. Inspect data with `psql "$DATABASE_OWNER_URL"`.

## Deployment (not yet done)

Vercel plus a hosted PostgreSQL (for example Neon). Create the `bizpilot_app` role without
`BYPASSRLS`, run `npm run db:migrate` with the owner URL, and set the variables from `.env.example`
with `EMAIL_TRANSPORT=resend`.

## Common errors

| Error | Fix |
|---|---|
| `ECONNREFUSED :5432` | `npm run db:start` |
| `password authentication failed` | run `npm run db:setup` again |
| `permission denied for table` | run `npm run db:migrate` |
| Verification mail missing | look in the terminal or `.data/outbox` |
