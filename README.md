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

## Daily closing (Shop Summary)

For shops that close each day against a factory bill. Open **Daily closing**, pick the date, type the
day's expenses, factory bill, goods prices, pack, system sale and note count, then save and
print. The formulas are in `src/modules/closing/domain.ts`.

- T.C is worked out as Pack + note count, so I.T always equals the note count.
- Pending and the cash left in the drawer carry into the next saved day.
- Saving a date again corrects it; every version stays in the audit log.
- These figures are a sheet of their own: they are not posted to Expenses, Reports or the journal.
- Owners and managers only.

## Licence (desktop app only)

A new business gets a 14-day trial (`TRIAL_DAYS` in `src/modules/license/domain.ts`). After that,
records can be seen and printed but nothing new can be added. To activate a shop, take the computer
code from its **Settings** screen and run:

```bash
npm run license -- issue ABCD-1234-ABCD-1234 "Shop name" 2027-12-31
```

Leave the date off for a licence that never expires, then send the printed key to the shop.

- The private key is in `~/.bizpilot-license/private.pem`. Back it up and never commit or share it.
  Without it no new keys can be made.
- A key works on one computer. A new computer needs a new key.
- This is an offline check: it stops casual copying, not a determined programmer.

**Forgotten password:** the desktop app sends no email. The shop opens **Forgot password** on the
login screen and sends you the computer code and their login email; you run

```bash
npm run license -- reset ABCD-1234-ABCD-1234 owner@example.com
```

and send back the key, which works until tomorrow. Check that the person asking really is the owner:
with this key, whoever sits at that computer can set the password.

**Keyboard:** Enter goes to the next box and saves from the last; ↑ ↓ move between boxes. In the
POS, Enter on an empty search box jumps to the money and Enter again saves the bill; on the receipt
Enter starts a new one. F2 returns to search, F9 saves.

**Owner summary:** on Daily closing, **WhatsApp to owner** opens a message with the day's totals to
the business phone number from Settings. Nothing is sent until you press send in WhatsApp.

## Windows installer (built on the Mac, not yet tried on Windows)

```bash
npm --prefix desktop run fetch:win
```

```bash
npm run desktop:build:win
```

The result is `desktop/dist/BizPilot-Setup-<version>.exe` (64-bit Windows 10 or 11).

- The installer carries the Microsoft Visual C++ Redistributable (x64), which the database needs, and
  installs it if missing. Windows asks for permission at that step.
- The installer is not code-signed, so Windows SmartScreen warns: **More info → Run anyway**.
- Before selling, try on a real PC: install, create a business, sell, quit, reopen, activate,
  print, and restore a backup.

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
