// Demo business with an owner and a cashier. Local development only.
import { eq } from "drizzle-orm";

process.loadEnvFile();
if (process.env.VERCEL_ENV === "production") throw new Error("Refusing to seed production");

const { auth } = await import("../src/lib/auth");
const { db, withTenant } = await import("../src/db/client");
const { memberships, roles, user } = await import("../src/db/schema");
const { createOrganization, findMembership } = await import("../src/modules/organization/service");
const { importProducts } = await import("../src/modules/inventory/files");

const password = process.env.SEED_PASSWORD;
if (!password) throw new Error("Set SEED_PASSWORD in .env");

async function demoUser(name: string, email: string) {
  const [found] = await db.select().from(user).where(eq(user.email, email));
  if (found) return found.id;
  await auth.api.signUpEmail({ body: { name, email, password: password! } });
  const [created] = await db
    .update(user)
    .set({ emailVerified: true })
    .where(eq(user.email, email))
    .returning();
  return created!.id;
}

const owner = await demoUser("Demo Owner", "owner@demo.test");
const organizationId = await createOrganization(owner, {
  name: "Demo General Store",
  businessType: "grocery",
});

const cashier = await demoUser("Demo Cashier", "cashier@demo.test");
await withTenant({ organizationId }, async (tx) => {
  const [role] = await tx.select().from(roles).where(eq(roles.name, "Cashier"));
  await tx
    .insert(memberships)
    .values({ organizationId, userId: cashier, roleId: role!.id })
    .onConflictDoNothing();
});

const ctx = await findMembership(owner);
const { listStock } = await import("../src/modules/inventory/service");
const scope = {
  userId: owner,
  organizationId,
  branchId: ctx!.branchId,
  permissions: ctx!.permissions,
};
if ((await listStock(scope)).total === 0) {
  // name, variant, sku, category, unit, buy, sell, minimum, stock
  const demo = [
    ["Sugar", "1 kg", "SUG-1", "Grocery", "pcs", 140, 160, 20, 85],
    ["Sugar", "5 kg", "SUG-5", "Grocery", "pcs", 690, 760, 5, 4],
    ["Basmati Rice", "5 kg", "RIC-5", "Grocery", "pcs", 1500, 1750, 10, 32],
    ["Cooking Oil", "1 ltr", "OIL-1", "Grocery", "pcs", 480, 540, 15, 9],
    ["Tea", "430 g", "TEA-430", "Beverages", "pcs", 720, 820, 10, 0],
    ["Milk", "1 ltr", "MLK-1", "Dairy", "pcs", 250, 280, 24, 60],
    ["Soap", "", "SOP-1", "Personal care", "pcs", 95, 120, 12, 48],
    ["Flour", "", "FLR-1", "Grocery", "kg", 110, 130, 50, 210],
  ];
  const header = ["name", "variant", "sku", "category", "unit", "purchase_price"];
  await importProducts(scope, [[...header, "sale_price", "min_stock", "opening_stock"], ...demo]);
}

console.log("Seeded owner@demo.test and cashier@demo.test (password: SEED_PASSWORD in .env)");
process.exit(0);
