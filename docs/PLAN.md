# BizPilot: Architecture and Phase Plan (draft for approval)

Status: proposal only. No application code exists yet. Package versions were read from npm on 2026-12-28.

## 1. Requirement analysis

**The core of the product** is four things that must never disagree: stock, money, what customers owe, and what you owe suppliers. Everything else (dashboard, reports, AI) reads from those. So the design is built around append-only records, database transactions and tenant isolation.

**Scope risk.** The full list (modules A to O) is a large product. I recommend that the first version you sell ends after Phase 5 plus basic staff logins and manual subscription activation: one shop can then run products, purchases, sales, credit and expenses. AI, WhatsApp, multi-branch screens and online billing follow real customer feedback.

**Decided now because it is costly to add later**

- `organization_id` and `branch_id` on business data from the first migration. A new business gets one default branch.
- Urdu and right-to-left layout from the first screen.
- Permissions checked on the server from Phase 1. The screens for managing staff come in Phase 8.
- Client-generated IDs (UUIDv7) and idempotency keys on sales and payments, so double clicks do not double-charge and offline POS stays possible.

## 2. Stack

| Area | Choice | Version | Reason |
|---|---|---|---|
| Framework | Next.js App Router | 16.5 | As requested |
| UI runtime | React | 19.3 | As requested |
| Language | TypeScript strict | **6.0.x** | 7.1 is out, but typescript-eslint and eslint-config-next accept only `<6.1` |
| Runtime | Node.js | **24 LTS** | Your machine has 23.9.0, which Vitest 5 does not support |
| Database | PostgreSQL | 17 or newer | Row-level security, exact decimals |
| ORM | Drizzle + drizzle-kit | 0.45 / 0.31 | See below |
| Auth | Better Auth | 1.7 | Auth.js v5 is still in beta on npm |
| UI | Ant Design + Tailwind | 6.7 / 4.3 | Ant for tables and forms, Tailwind for layout; both read one set of design tokens |
| Client state | Zustand | 5 | Only the POS cart and UI preferences; other data comes from the server |
| Validation | Zod | 4 | One schema shared by form and server |
| Money math | decimal.js | 10 | No JavaScript floating point for money |
| Languages | next-intl | 4 | English and Urdu |
| Charts | Recharts | 3 | As requested |
| Tests | Vitest, Testing Library, Playwright | 5 / latest / 1.66 | As requested |
| AI | Claude API | SDK 1.x | Server-side tool calling |

**Why Drizzle, not Prisma**

- Stock operations need row locks (`SELECT ... FOR UPDATE`) and reports need complex SQL. Drizzle expresses both directly.
- Row-level security policies can be declared in the schema.
- Better Auth 1.7 lists Prisma support up to 7, while the current Prisma is 8, which also needs Node 22.18+ or 24.11+.
- Cost of this choice: Drizzle's stable line is pre-1.0 (1.0 is in beta), and Prisma's tooling is friendlier for beginners.

Commands will therefore be `npm run db:generate`, `db:migrate`, `db:seed`, not `npx prisma ...`.

## 3. Architecture

A modular monolith: one Next.js app and one PostgreSQL database.

```mermaid
flowchart TD
  B[Browser: desktop, tablet, phone] --> P[proxy.ts: locale and optimistic redirect only]
  P --> RSC[Server Components: reads]
  P --> SA[Server Actions: form writes]
  P --> RH[Route Handlers: auth, import/export, AI stream, webhooks, cron]
  RSC --> S
  SA --> S
  RH --> S
  S[Service layer: session, permission, Zod, business rules] --> R[Repositories inside a tenant transaction]
  R --> DB[(PostgreSQL with RLS)]
  S --> X[Adapters: email, file storage, AI, WhatsApp, payments]
```

Rules:

1. Only the service layer changes data. Server Actions and Route Handlers stay thin.
2. Every service starts with `requireContext(permission)`, which returns user, organization, allowed branches and permissions. Organization ID never comes from the request body.
3. `proxy.ts` is not the security boundary. Next.js docs say it should not be used for full authorization.
4. Domain calculations (tax, discount, average cost, profit) are pure functions with unit tests.

### Tenant isolation (three layers)

1. Repositories require a tenant context and filter by `organization_id`.
2. PostgreSQL row-level security. Each transaction sets `app.org_id`; the app connects as a role that cannot bypass RLS.
3. Composite foreign keys `(organization_id, id)`, so a sale cannot point at another business's product.

### Stock rules

- `stock_movements` is append-only. `inventory_balances` is a cached total updated in the same transaction.
- Balance rows are locked in a fixed order to avoid deadlocks.
- Negative stock is blocked by default, with a per-business setting.
- Costing: moving weighted average per branch and variant. Each sale line stores its cost at the time of sale, so old profit never changes. Batches track expiry and pick the earliest first.
- Every product has at least one variant, so stock always references a variant. Stock is held in the base unit.

### Money rules

- Amounts are `numeric(19,4)`, quantities `numeric(18,4)`.
- Posted sales, purchases and payments are never edited. They are reversed by a return or a voiding entry.
- A small double-entry journal is posted automatically by each sale, purchase, payment and expense. The shopkeeper never sees debits and credits. Profit and loss, cash flow and party ledgers all read from it.
- Revenue (net of tax, discounts, returns) minus cost of goods sold = gross profit. Gross profit minus operating expenses = net profit.

### AI assistant (Phase 7)

The model gets a fixed set of read-only tools (`getProfit`, `getTopProducts`, `getReceivables` and so on), never raw SQL. The server injects the organization and branch scope. Numbers come from database queries, and each answer shows its period and source. Any write is a proposal that the user confirms and that passes the normal permission checks.

### Security and operations

- Email verification, secure cookies, session revocation, rate limits on login, reset and AI endpoints.
- Zod on every input; file type and size checks on uploads; protection against spreadsheet formula injection in Excel/CSV export.
- Audit log for sensitive actions, written in the same transaction.
- Structured logs and error tracking. Daily backups with point-in-time recovery, and a tested restore before launch.
- Secrets in environment variables, checked at startup.

## 4. Database schema

All business tables have `id`, `organization_id`, `created_at`, `updated_at`. Master data (products, customers, suppliers) is soft-deleted.

| Group | Tables |
|---|---|
| Identity | users, sessions, accounts, verifications |
| Tenancy and access | organizations, memberships, roles, role_permissions, membership_branches, invitations, branches |
| Catalog | categories, brands, units, unit_conversions, products, product_variants, product_images |
| Inventory | inventory_balances, stock_batches, stock_movements, stock_adjustments, stock_transfers, stock_transfer_items |
| Parties | customers, suppliers |
| Purchasing | purchase_orders, purchase_order_items, goods_receipts, goods_receipt_items, purchases, purchase_items |
| Sales | sales, sale_items |
| Returns and money | returns, return_items, payments, payment_allocations, money_accounts |
| Accounting | ledger_accounts, journal_entries, journal_lines, expense_categories, expenses |
| System | notifications, audit_logs, document_sequences, idempotency_keys |
| SaaS | plans, subscriptions, usage_counters, billing_invoices |

```mermaid
erDiagram
  USERS ||--o{ MEMBERSHIPS : has
  ORGANIZATIONS ||--o{ MEMBERSHIPS : has
  ROLES ||--o{ MEMBERSHIPS : assigned
  ROLES ||--o{ ROLE_PERMISSIONS : grants
  ORGANIZATIONS ||--o{ BRANCHES : owns
  ORGANIZATIONS ||--o{ SUBSCRIPTIONS : holds
  PLANS ||--o{ SUBSCRIPTIONS : defines

  CATEGORIES ||--o{ PRODUCTS : groups
  BRANDS ||--o{ PRODUCTS : labels
  UNITS ||--o{ PRODUCTS : base_unit
  PRODUCTS ||--|{ PRODUCT_VARIANTS : has
  PRODUCT_VARIANTS ||--o{ INVENTORY_BALANCES : stocked_as
  BRANCHES ||--o{ INVENTORY_BALANCES : holds
  PRODUCT_VARIANTS ||--o{ STOCK_MOVEMENTS : moves
  BRANCHES ||--o{ STOCK_MOVEMENTS : at
  PRODUCT_VARIANTS ||--o{ STOCK_BATCHES : batched

  SUPPLIERS ||--o{ PURCHASE_ORDERS : receives
  PURCHASE_ORDERS ||--o{ GOODS_RECEIPTS : fulfilled_by
  SUPPLIERS ||--o{ PURCHASES : bills
  PURCHASES ||--|{ PURCHASE_ITEMS : contains
  PRODUCT_VARIANTS ||--o{ PURCHASE_ITEMS : bought

  CUSTOMERS |o--o{ SALES : places
  SALES ||--|{ SALE_ITEMS : contains
  PRODUCT_VARIANTS ||--o{ SALE_ITEMS : sold
  SALES ||--o{ RETURNS : reversed_by
  PURCHASES ||--o{ RETURNS : reversed_by
  RETURNS ||--|{ RETURN_ITEMS : contains

  CUSTOMERS |o--o{ PAYMENTS : pays
  SUPPLIERS |o--o{ PAYMENTS : paid
  PAYMENTS ||--o{ PAYMENT_ALLOCATIONS : split_into
  SALES |o--o{ PAYMENT_ALLOCATIONS : settled_by
  PURCHASES |o--o{ PAYMENT_ALLOCATIONS : settled_by

  JOURNAL_ENTRIES ||--|{ JOURNAL_LINES : contains
  LEDGER_ACCOUNTS ||--o{ JOURNAL_LINES : posted_to
  EXPENSE_CATEGORIES ||--o{ EXPENSES : classifies
```

Key constraints and indexes:

- Unique per organization: variant SKU, barcode, invoice number, membership per user.
- Unique balance per `(organization_id, branch_id, variant_id, batch_id)`, treating an empty batch as equal (`NULLS NOT DISTINCT`).
- Indexes lead with `organization_id`, then date, party or product.
- Checks: quantities positive on document lines, journal entries balance to zero (enforced in the service and by a deferred database trigger).
- Invoice numbers come from `document_sequences` under a row lock.

## 5. Folder structure

```
bizpilot/
├── src/
│   ├── app/[locale]/
│   │   ├── (marketing)/
│   │   ├── (auth)/
│   │   ├── (app)/          dashboard, products, inventory, sales, pos, ...
│   │   └── (admin)/        super admin
│   ├── app/api/
│   ├── modules/<name>/     actions.ts, service.ts, repository.ts, schema.ts, domain.ts, components/
│   ├── components/         shared UI
│   ├── db/                 schema, migrations, rls, seed
│   ├── lib/                auth, tenancy, permissions, money, env, logger, rate-limit
│   ├── i18n/  messages/    en.json, ur.json
│   └── proxy.ts
├── tests/                  integration/, e2e/
└── docs/                   architecture, ER diagram, deployment, checklist
```

Unit tests sit next to their code.

## 6. Phases

Each phase ends only when lint, type check, its tests and a browser check pass, and the README is updated.

| Phase | Delivers | Done when |
|---|---|---|
| 1 | Setup, base schema, RLS, registration, login, verification, reset, organization, permissions, app shell, English/Urdu, light/dark, dashboard with real empty states | A second business cannot read the first one's rows, proven by tests |
| 2 | Products, variants, units, categories, images, Excel/CSV import and export, stock in/out, adjustments, history, low stock | Balances equal the sum of movements under concurrent writes |
| 3 | Suppliers, purchase orders, receiving, invoices, returns, supplier payments, journal | Receiving raises stock and payable correctly |
| 4 | Customers, POS, barcode, discounts, tax, credit, partial payments, receipts, returns | Full sale, credit and return flow passes end to end |
| 5 | Expenses, cash in/out, profit and loss, cash flow, reports, PDF/Excel export | Report totals reconcile with the journal |
| 6 | Notifications, analytics, scheduled jobs, optional WhatsApp | Alerts fire once, not repeatedly |
| 7 | AI assistant | Answers match report figures; isolation tests pass |
| 8 | Branch screens, transfers, staff invites, custom roles, activity log | Cashier and manager limits are enforced on the server |
| 9 | Plans, trials, limits, usage, billing history, super admin, payment provider | Provider researched and chosen with you |
| 10 | Security review, load test, restore drill, deployment | Production checklist complete |

Demo seed data grows with each phase. Your 17 end-to-end workflows are added in the phase that builds them.

## 7. Not done yet

- **Competitor research, pricing and launch strategy** (your section 11) has not been started. It needs live web research with sources, and can run before or alongside Phase 1.
- **Payment providers** for Pakistan are not yet researched.
- No external service is configured. Email, file storage, AI, WhatsApp and payments each need your accounts.

## 8. Decisions for you

1. **Location:** `~/Documents/BizPilot`, its own Git repository, separate from Sunhub.
2. **Local database:** neither PostgreSQL nor Docker is installed. Recommended: PostgreSQL through Homebrew. Alternative: a free cloud database such as Neon.
3. **Node:** install Node 24 LTS alongside 23.9, using a version manager so your Sunhub setup keeps working.
4. **Hosting:** Vercel as requested. Check Vercel's plan terms before selling, as the free Hobby plan is meant for non-commercial use.
5. **First sellable version:** as described in section 1, or all ten phases before launch.

## Phase 3 as built

To keep it simple: a goods receipt and the supplier's bill are one record (`purchases`); payments are
on the supplier's running account, not allocated to single bills; ledger accounts are a fixed list in
code rather than a table.

## Phase 4 and 5 as built

Sale returns reduce udhaar first and refund the rest. Customer payments share the `payments` table
with supplier payments. Expense categories are free text. Backups copy the stopped database folder,
because the bundled PostgreSQL has no `pg_dump`.
