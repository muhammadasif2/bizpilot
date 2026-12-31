import {
  bigint,
  boolean,
  check,
  customType,
  date,
  foreignKey,
  index,
  integer,
  jsonb,
  numeric,
  pgTable,
  primaryKey,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
  type AnyPgColumn,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import type { Closing } from "../modules/closing/schema.ts";
import { v7 as uuidv7 } from "uuid";

const id = () =>
  uuid("id")
    .primaryKey()
    .$defaultFn(() => uuidv7());
const createdAt = () => timestamp("created_at", { withTimezone: true }).notNull().defaultNow();
const updatedAt = () =>
  timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date());

/* Identity tables, owned by Better Auth */

export const user = pgTable("users", {
  id: id(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified").notNull().default(false),
  image: text("image"),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const session = pgTable(
  "sessions",
  {
    id: id(),
    userId: uuid("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    token: text("token").notNull().unique(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("sessions_user_idx").on(t.userId)],
);

export const account = pgTable(
  "accounts",
  {
    id: id(),
    userId: uuid("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    accountId: text("account_id").notNull(),
    providerId: text("provider_id").notNull(),
    accessToken: text("access_token"),
    refreshToken: text("refresh_token"),
    idToken: text("id_token"),
    accessTokenExpiresAt: timestamp("access_token_expires_at", { withTimezone: true }),
    refreshTokenExpiresAt: timestamp("refresh_token_expires_at", { withTimezone: true }),
    scope: text("scope"),
    password: text("password"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("accounts_user_idx").on(t.userId)],
);

export const verification = pgTable(
  "verifications",
  {
    id: id(),
    identifier: text("identifier").notNull(),
    value: text("value").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("verifications_identifier_idx").on(t.identifier)],
);

export const rateLimit = pgTable("rate_limits", {
  id: id(),
  key: text("key").notNull().unique(),
  count: integer("count").notNull(),
  lastRequest: bigint("last_request", { mode: "number" }).notNull(),
});

/* Tenant tables: protected by row-level security (see the rls migration) */

export const organizations = pgTable("organizations", {
  id: id(),
  name: text("name").notNull(),
  businessType: text("business_type").notNull(),
  phone: text("phone"),
  currency: text("currency").notNull().default("PKR"),
  timezone: text("timezone").notNull().default("Asia/Karachi"),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

const orgId = () =>
  uuid("organization_id")
    .notNull()
    .references(() => organizations.id, { onDelete: "cascade" });

export const branches = pgTable(
  "branches",
  {
    id: id(),
    organizationId: orgId(),
    name: text("name").notNull(),
    isDefault: boolean("is_default").notNull().default(false),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    unique("branches_org_id_uq").on(t.organizationId, t.id),
    uniqueIndex("branches_org_name_uq").on(t.organizationId, t.name),
  ],
);

export const roles = pgTable(
  "roles",
  {
    id: id(),
    organizationId: orgId(),
    name: text("name").notNull(),
    isSystem: boolean("is_system").notNull().default(false),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    unique("roles_org_id_uq").on(t.organizationId, t.id),
    uniqueIndex("roles_org_name_uq").on(t.organizationId, t.name),
  ],
);

export const rolePermissions = pgTable(
  "role_permissions",
  {
    organizationId: orgId(),
    roleId: uuid("role_id").notNull(),
    permission: text("permission").notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.roleId, t.permission] }),
    foreignKey({
      columns: [t.organizationId, t.roleId],
      foreignColumns: [roles.organizationId, roles.id],
    }).onDelete("cascade"),
  ],
);

export const memberships = pgTable(
  "memberships",
  {
    id: id(),
    organizationId: orgId(),
    userId: uuid("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    roleId: uuid("role_id").notNull(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    unique("memberships_org_id_uq").on(t.organizationId, t.id),
    uniqueIndex("memberships_org_user_uq").on(t.organizationId, t.userId),
    index("memberships_user_idx").on(t.userId),
    foreignKey({
      columns: [t.organizationId, t.roleId],
      foreignColumns: [roles.organizationId, roles.id],
    }),
  ],
);

export const membershipBranches = pgTable(
  "membership_branches",
  {
    organizationId: orgId(),
    membershipId: uuid("membership_id").notNull(),
    branchId: uuid("branch_id").notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.membershipId, t.branchId] }),
    foreignKey({
      columns: [t.organizationId, t.membershipId],
      foreignColumns: [memberships.organizationId, memberships.id],
    }).onDelete("cascade"),
    foreignKey({
      columns: [t.organizationId, t.branchId],
      foreignColumns: [branches.organizationId, branches.id],
    }).onDelete("cascade"),
  ],
);

export const auditLogs = pgTable(
  "audit_logs",
  {
    id: id(),
    organizationId: orgId(),
    actorUserId: uuid("actor_user_id").references(() => user.id, { onDelete: "set null" }),
    action: text("action").notNull(),
    entityType: text("entity_type").notNull(),
    entityId: uuid("entity_id"),
    details: jsonb("details"),
    createdAt: createdAt(),
  },
  (t) => [index("audit_logs_org_created_idx").on(t.organizationId, t.createdAt)],
);

/* Catalog and inventory */

const bytea = customType<{ data: Buffer }>({ dataType: () => "bytea" });
const amount = (name: string) => numeric(name, { precision: 19, scale: 4 }).notNull().default("0");
const qty = (name: string) => numeric(name, { precision: 18, scale: 4 }).notNull().default("0");
const deletedAt = () => timestamp("deleted_at", { withTimezone: true });

// Categories, brands and units are all "a named list owned by a business".
function namedList(table: string) {
  return pgTable(
    table,
    { id: id(), organizationId: orgId(), name: text("name").notNull(), createdAt: createdAt() },
    (t) => [
      unique(`${table}_org_id_uq`).on(t.organizationId, t.id),
      uniqueIndex(`${table}_org_name_uq`).on(t.organizationId, sql`lower(${t.name})`),
    ],
  );
}
export const categories = namedList("categories");
export const brands = namedList("brands");
export const units = namedList("units");

export const products = pgTable(
  "products",
  {
    id: id(),
    organizationId: orgId(),
    name: text("name").notNull(),
    categoryId: uuid("category_id"),
    brandId: uuid("brand_id"),
    unitId: uuid("unit_id").notNull(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
    deletedAt: deletedAt(),
  },
  (t) => [
    unique("products_org_id_uq").on(t.organizationId, t.id),
    index("products_org_name_idx").on(t.organizationId, t.name),
    // Composite keys: a product can only point at its own business's lists.
    foreignKey({
      columns: [t.organizationId, t.categoryId],
      foreignColumns: [categories.organizationId, categories.id],
    }),
    foreignKey({
      columns: [t.organizationId, t.brandId],
      foreignColumns: [brands.organizationId, brands.id],
    }),
    foreignKey({
      columns: [t.organizationId, t.unitId],
      foreignColumns: [units.organizationId, units.id],
    }),
  ],
);

export const productVariants = pgTable(
  "product_variants",
  {
    id: id(),
    organizationId: orgId(),
    productId: uuid("product_id").notNull(),
    name: text("name").notNull().default(""),
    sku: text("sku").notNull(),
    barcode: text("barcode"),
    purchasePrice: amount("purchase_price"),
    salePrice: amount("sale_price"),
    minStock: qty("min_stock"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
    deletedAt: deletedAt(),
  },
  (t) => [
    unique("product_variants_org_id_uq").on(t.organizationId, t.id),
    uniqueIndex("product_variants_org_sku_uq")
      .on(t.organizationId, sql`lower(${t.sku})`)
      .where(sql`deleted_at is null`),
    uniqueIndex("product_variants_org_barcode_uq")
      .on(t.organizationId, t.barcode)
      .where(sql`deleted_at is null`),
    index("product_variants_product_idx").on(t.productId),
    foreignKey({
      columns: [t.organizationId, t.productId],
      foreignColumns: [products.organizationId, products.id],
    }).onDelete("cascade"),
  ],
);

export const productImages = pgTable(
  "product_images",
  {
    productId: uuid("product_id").primaryKey(),
    organizationId: orgId(),
    mimeType: text("mime_type").notNull(),
    data: bytea("data").notNull(),
    updatedAt: updatedAt(),
  },
  (t) => [
    foreignKey({
      columns: [t.organizationId, t.productId],
      foreignColumns: [products.organizationId, products.id],
    }).onDelete("cascade"),
  ],
);

export const inventoryBalances = pgTable(
  "inventory_balances",
  {
    organizationId: orgId(),
    branchId: uuid("branch_id").notNull(),
    variantId: uuid("variant_id").notNull(),
    quantity: qty("quantity"),
    averageCost: amount("average_cost"),
    updatedAt: updatedAt(),
  },
  (t) => [
    primaryKey({ columns: [t.branchId, t.variantId] }),
    check("inventory_balances_not_negative", sql`${t.quantity} >= 0`),
    foreignKey({
      columns: [t.organizationId, t.branchId],
      foreignColumns: [branches.organizationId, branches.id],
    }),
    foreignKey({
      columns: [t.organizationId, t.variantId],
      foreignColumns: [productVariants.organizationId, productVariants.id],
    }),
  ],
);

// Append-only. A balance always equals the sum of its movements.
export const stockMovements = pgTable(
  "stock_movements",
  {
    id: id(),
    organizationId: orgId(),
    branchId: uuid("branch_id").notNull(),
    variantId: uuid("variant_id").notNull(),
    type: text("type", { enum: ["opening", "in", "out", "count"] }).notNull(),
    quantity: qty("quantity"), // signed
    balanceAfter: qty("balance_after"),
    unitCost: amount("unit_cost"),
    note: text("note"),
    createdBy: uuid("created_by").references(() => user.id, { onDelete: "set null" }),
    createdAt: createdAt(),
  },
  (t) => [
    index("stock_movements_org_created_idx").on(t.organizationId, t.createdAt),
    index("stock_movements_variant_idx").on(t.variantId, t.createdAt),
    foreignKey({
      columns: [t.organizationId, t.branchId],
      foreignColumns: [branches.organizationId, branches.id],
    }),
    foreignKey({
      columns: [t.organizationId, t.variantId],
      foreignColumns: [productVariants.organizationId, productVariants.id],
    }),
  ],
);

/* Purchasing and the journal */

const branchId = () => uuid("branch_id").notNull();
const createdBy = () => uuid("created_by").references(() => user.id, { onDelete: "set null" });
const docDate = () => date("doc_date").notNull();

export const suppliers = pgTable(
  "suppliers",
  {
    id: id(),
    organizationId: orgId(),
    name: text("name").notNull(),
    phone: text("phone"),
    address: text("address"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
    deletedAt: deletedAt(),
  },
  (t) => [unique("suppliers_org_id_uq").on(t.organizationId, t.id)],
);

// Composite keys keep every document inside one business.
const ownSupplier = (t: { organizationId: AnyPgColumn; supplierId: AnyPgColumn }) =>
  foreignKey({
    columns: [t.organizationId, t.supplierId],
    foreignColumns: [suppliers.organizationId, suppliers.id],
  });
const ownVariant = (t: { organizationId: AnyPgColumn; variantId: AnyPgColumn }) =>
  foreignKey({
    columns: [t.organizationId, t.variantId],
    foreignColumns: [productVariants.organizationId, productVariants.id],
  });

// A header shared by orders, bills and returns.
const documentColumns = () => ({
  id: id(),
  organizationId: orgId(),
  branchId: branchId(),
  supplierId: uuid("supplier_id").notNull(),
  number: integer("number").notNull(),
  date: docDate(),
  note: text("note"),
  total: amount("total"),
  createdBy: createdBy(),
  createdAt: createdAt(),
});

export const purchaseOrders = pgTable(
  "purchase_orders",
  {
    ...documentColumns(),
    status: text("status", { enum: ["open", "partial", "received", "cancelled"] })
      .notNull()
      .default("open"),
  },
  (t) => [
    unique("purchase_orders_org_id_uq").on(t.organizationId, t.id),
    uniqueIndex("purchase_orders_org_number_uq").on(t.organizationId, t.number),
    ownSupplier(t),
  ],
);

export const purchaseOrderItems = pgTable(
  "purchase_order_items",
  {
    id: id(),
    organizationId: orgId(),
    orderId: uuid("order_id").notNull(),
    variantId: uuid("variant_id").notNull(),
    quantity: qty("quantity"),
    unitCost: amount("unit_cost"),
    receivedQuantity: qty("received_quantity"),
  },
  (t) => [
    foreignKey({
      columns: [t.organizationId, t.orderId],
      foreignColumns: [purchaseOrders.organizationId, purchaseOrders.id],
    }).onDelete("cascade"),
    ownVariant(t),
    check("purchase_order_items_quantity", sql`${t.quantity} > 0`),
  ],
);

// Goods received together with the supplier's bill.
export const purchases = pgTable(
  "purchases",
  { ...documentColumns(), orderId: uuid("order_id"), billNumber: text("bill_number") },
  (t) => [
    unique("purchases_org_id_uq").on(t.organizationId, t.id),
    uniqueIndex("purchases_org_number_uq").on(t.organizationId, t.number),
    ownSupplier(t),
    foreignKey({
      columns: [t.organizationId, t.orderId],
      foreignColumns: [purchaseOrders.organizationId, purchaseOrders.id],
    }),
  ],
);

export const purchaseItems = pgTable(
  "purchase_items",
  {
    id: id(),
    organizationId: orgId(),
    purchaseId: uuid("purchase_id").notNull(),
    variantId: uuid("variant_id").notNull(),
    quantity: qty("quantity"),
    unitCost: amount("unit_cost"),
  },
  (t) => [
    unique("purchase_items_org_id_uq").on(t.organizationId, t.id),
    foreignKey({
      columns: [t.organizationId, t.purchaseId],
      foreignColumns: [purchases.organizationId, purchases.id],
    }).onDelete("cascade"),
    ownVariant(t),
    check("purchase_items_quantity", sql`${t.quantity} > 0`),
  ],
);

export const purchaseReturns = pgTable(
  "purchase_returns",
  { ...documentColumns(), purchaseId: uuid("purchase_id").notNull() },
  (t) => [
    unique("purchase_returns_org_id_uq").on(t.organizationId, t.id),
    uniqueIndex("purchase_returns_org_number_uq").on(t.organizationId, t.number),
    ownSupplier(t),
    foreignKey({
      columns: [t.organizationId, t.purchaseId],
      foreignColumns: [purchases.organizationId, purchases.id],
    }),
  ],
);

export const purchaseReturnItems = pgTable(
  "purchase_return_items",
  {
    id: id(),
    organizationId: orgId(),
    returnId: uuid("return_id").notNull(),
    purchaseItemId: uuid("purchase_item_id").notNull(),
    quantity: qty("quantity"),
  },
  (t) => [
    foreignKey({
      columns: [t.organizationId, t.returnId],
      foreignColumns: [purchaseReturns.organizationId, purchaseReturns.id],
    }).onDelete("cascade"),
    foreignKey({
      columns: [t.organizationId, t.purchaseItemId],
      foreignColumns: [purchaseItems.organizationId, purchaseItems.id],
    }),
    check("purchase_return_items_quantity", sql`${t.quantity} > 0`),
  ],
);

/* Sales */

export const customers = pgTable(
  "customers",
  {
    id: id(),
    organizationId: orgId(),
    name: text("name").notNull(),
    phone: text("phone"),
    address: text("address"),
    creditLimit: numeric("credit_limit", { precision: 19, scale: 4 }), // null = no limit
    createdAt: createdAt(),
    updatedAt: updatedAt(),
    deletedAt: deletedAt(),
  },
  (t) => [unique("customers_org_id_uq").on(t.organizationId, t.id)],
);
const ownCustomer = (t: { organizationId: AnyPgColumn; customerId: AnyPgColumn }) =>
  foreignKey({
    columns: [t.organizationId, t.customerId],
    foreignColumns: [customers.organizationId, customers.id],
  });

// A header shared by sales and their returns. No customer means a walk-in, paid in full.
const saleColumns = () => ({
  id: id(),
  organizationId: orgId(),
  branchId: branchId(),
  customerId: uuid("customer_id"),
  number: integer("number").notNull(),
  date: docDate(),
  note: text("note"),
  tax: amount("tax"),
  total: amount("total"),
  method: text("method", { enum: ["cash", "bank"] }).notNull(),
  createdBy: createdBy(),
  createdAt: createdAt(),
});

export const sales = pgTable(
  "sales",
  {
    ...saleColumns(),
    subtotal: amount("subtotal"),
    discount: amount("discount"),
    paid: amount("paid"),
  },
  (t) => [
    unique("sales_org_id_uq").on(t.organizationId, t.id),
    uniqueIndex("sales_org_number_uq").on(t.organizationId, t.number),
    index("sales_org_date_idx").on(t.organizationId, t.date),
    ownCustomer(t),
  ],
);

export const saleItems = pgTable(
  "sale_items",
  {
    id: id(),
    organizationId: orgId(),
    saleId: uuid("sale_id").notNull(),
    variantId: uuid("variant_id").notNull(),
    quantity: qty("quantity"),
    unitPrice: amount("unit_price"),
    unitCost: amount("unit_cost"), // cost on the day, so old profit never changes
  },
  (t) => [
    unique("sale_items_org_id_uq").on(t.organizationId, t.id),
    foreignKey({
      columns: [t.organizationId, t.saleId],
      foreignColumns: [sales.organizationId, sales.id],
    }).onDelete("cascade"),
    ownVariant(t),
    check("sale_items_quantity", sql`${t.quantity} > 0`),
  ],
);

export const saleReturns = pgTable(
  "sale_returns",
  { ...saleColumns(), saleId: uuid("sale_id").notNull(), refund: amount("refund") },
  (t) => [
    unique("sale_returns_org_id_uq").on(t.organizationId, t.id),
    uniqueIndex("sale_returns_org_number_uq").on(t.organizationId, t.number),
    ownCustomer(t),
    foreignKey({
      columns: [t.organizationId, t.saleId],
      foreignColumns: [sales.organizationId, sales.id],
    }),
  ],
);

export const saleReturnItems = pgTable(
  "sale_return_items",
  {
    id: id(),
    organizationId: orgId(),
    returnId: uuid("return_id").notNull(),
    saleItemId: uuid("sale_item_id").notNull(),
    quantity: qty("quantity"),
  },
  (t) => [
    foreignKey({
      columns: [t.organizationId, t.returnId],
      foreignColumns: [saleReturns.organizationId, saleReturns.id],
    }).onDelete("cascade"),
    foreignKey({
      columns: [t.organizationId, t.saleItemId],
      foreignColumns: [saleItems.organizationId, saleItems.id],
    }),
    check("sale_return_items_quantity", sql`${t.quantity} > 0`),
  ],
);

// Money paid to a supplier or received from a customer. A mistake is voided, never edited.
export const payments = pgTable(
  "payments",
  {
    id: id(),
    organizationId: orgId(),
    branchId: branchId(),
    supplierId: uuid("supplier_id"),
    customerId: uuid("customer_id"),
    amount: amount("amount"),
    method: text("method", { enum: ["cash", "bank"] }).notNull(),
    date: docDate(),
    note: text("note"),
    voidedAt: timestamp("voided_at", { withTimezone: true }),
    createdBy: createdBy(),
    createdAt: createdAt(),
  },
  (t) => [
    ownSupplier(t),
    ownCustomer(t),
    check("payments_amount", sql`${t.amount} > 0`),
    check("payments_one_party", sql`num_nonnulls(${t.supplierId}, ${t.customerId}) = 1`),
  ],
);

// Shop running costs. A mistake is voided, never edited.
export const expenses = pgTable(
  "expenses",
  {
    id: id(),
    organizationId: orgId(),
    branchId: branchId(),
    category: text("category").notNull(),
    amount: amount("amount"),
    method: text("method", { enum: ["cash", "bank"] }).notNull(),
    date: docDate(),
    note: text("note"),
    voidedAt: timestamp("voided_at", { withTimezone: true }),
    createdBy: createdBy(),
    createdAt: createdAt(),
  },
  (t) => [
    index("expenses_org_date_idx").on(t.organizationId, t.date),
    check("expenses_amount", sql`${t.amount} > 0`),
  ],
);

/** The daily "Shop Summary" sheet. Only what was typed is stored; totals are worked out. */
export const dailyClosings = pgTable(
  "daily_closings",
  {
    id: id(),
    organizationId: orgId(),
    branchId: branchId(),
    date: docDate(),
    data: jsonb("data").$type<Closing>().notNull(),
    createdBy: createdBy(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [unique("daily_closings_day_uq").on(t.organizationId, t.branchId, t.date)],
);

export const ACCOUNTS = [
  "inventory",
  "payable",
  "cash",
  "bank",
  "adjustment",
  "receivable",
  "sales",
  "tax",
  "cogs",
  "expense",
] as const;

export const journalEntries = pgTable(
  "journal_entries",
  {
    id: id(),
    organizationId: orgId(),
    date: docDate(),
    source: text("source", {
      enum: ["opening", "purchase", "return", "payment", "void", "sale", "sale_return", "expense"],
    }).notNull(),
    sourceId: uuid("source_id").notNull(),
    memo: text("memo"),
    createdAt: createdAt(),
  },
  (t) => [
    unique("journal_entries_org_id_uq").on(t.organizationId, t.id),
    index("journal_entries_source_idx").on(t.sourceId),
  ],
);

// Debits are positive, credits negative; every entry adds up to zero.
export const journalLines = pgTable(
  "journal_lines",
  {
    id: id(),
    organizationId: orgId(),
    entryId: uuid("entry_id").notNull(),
    account: text("account", { enum: ACCOUNTS }).notNull(),
    supplierId: uuid("supplier_id"),
    customerId: uuid("customer_id"),
    amount: amount("amount"),
  },
  (t) => [
    foreignKey({
      columns: [t.organizationId, t.entryId],
      foreignColumns: [journalEntries.organizationId, journalEntries.id],
    }).onDelete("cascade"),
    ownSupplier(t),
    ownCustomer(t),
    index("journal_lines_customer_idx").on(t.customerId),
    index("journal_lines_entry_idx").on(t.entryId),
    index("journal_lines_supplier_idx").on(t.supplierId),
  ],
);
