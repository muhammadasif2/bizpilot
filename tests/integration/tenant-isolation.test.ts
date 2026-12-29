import { eq, sql } from "drizzle-orm";
import { v7 as uuidv7 } from "uuid";
import { beforeAll, describe, expect, it } from "vitest";
import { db, withTenant } from "@/db/client";
import { auditLogs, branches, memberships, organizations, roles, user } from "@/db/schema";
import { ForbiddenError } from "@/lib/permissions";
import {
  createOrganization,
  findMembership,
  updateOrganization,
} from "@/modules/organization/service";

async function newUser(name: string) {
  const [row] = await db
    .insert(user)
    .values({ name, email: `${uuidv7()}@example.test`, emailVerified: true })
    .returning();
  return row!.id;
}

const business = (name: string) => ({ name, businessType: "retail" as const });

let alice: string;
let bob: string;
let aliceOrg: string;
let bobOrg: string;

beforeAll(async () => {
  [alice, bob] = await Promise.all([newUser("Alice"), newUser("Bob")]);
  aliceOrg = await createOrganization(alice, business("Alice Traders"));
  bobOrg = await createOrganization(bob, business("Bob Mart"));
});

describe("organization setup", () => {
  it("makes the creator the owner with all permissions", async () => {
    const membership = await findMembership(alice);
    expect(membership?.roleName).toBe("Owner");
    expect(membership?.permissions.has("billing.manage")).toBe(true);
  });

  it("does not create a second business on a double submit", async () => {
    const carol = await newUser("Carol");
    const [first, second] = await Promise.all([
      createOrganization(carol, business("Carol One")),
      createOrganization(carol, business("Carol Two")),
    ]);
    expect(first).toBe(second);
  });
});

describe("tenant isolation (row-level security)", () => {
  it("returns nothing without a tenant", async () => {
    expect(await db.select().from(organizations)).toEqual([]);
    expect(await db.select().from(memberships)).toEqual([]);
  });

  it("hides another business even when queried without a filter", async () => {
    await withTenant({ userId: alice, organizationId: aliceOrg }, async (tx) => {
      expect((await tx.select().from(organizations)).map((o) => o.id)).toEqual([aliceOrg]);
      const rows = [...(await tx.select().from(branches)), ...(await tx.select().from(roles))];
      expect(rows.every((r) => r.organizationId === aliceOrg)).toBe(true);
    });
  });

  it("blocks updates to another business", async () => {
    await withTenant({ userId: alice, organizationId: aliceOrg }, async (tx) => {
      const changed = await tx
        .update(organizations)
        .set({ name: "Hacked" })
        .where(eq(organizations.id, bobOrg))
        .returning();
      expect(changed).toEqual([]);
    });
    expect((await findMembership(bob))?.organization.name).toBe("Bob Mart");
  });

  it("rejects inserting rows into another business", async () => {
    await expect(
      withTenant({ userId: alice, organizationId: aliceOrg }, (tx) =>
        tx.insert(branches).values({ organizationId: bobOrg, name: "Intruder" }),
      ),
    ).rejects.toThrow();
  });

  it("keeps the audit log append-only", async () => {
    await expect(
      withTenant({ organizationId: aliceOrg }, (tx) => tx.delete(auditLogs).where(sql`true`)),
    ).rejects.toThrow();
  });
});

describe("staff permissions", () => {
  it("stops a cashier from changing business settings", async () => {
    const cashier = await newUser("Cashier");
    await withTenant({ organizationId: aliceOrg }, async (tx) => {
      const [role] = await tx.select().from(roles).where(eq(roles.name, "Cashier"));
      await tx
        .insert(memberships)
        .values({ organizationId: aliceOrg, userId: cashier, roleId: role!.id });
    });
    await expect(updateOrganization(cashier, business("Renamed"))).rejects.toThrow(ForbiddenError);
  });
});
