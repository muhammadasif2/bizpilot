import { asc, eq, sql } from "drizzle-orm";
import { v7 as uuidv7 } from "uuid";
import { withTenant } from "@/db/client";
import {
  auditLogs,
  branches,
  membershipBranches,
  memberships,
  organizations,
  rolePermissions,
  roles,
} from "@/db/schema";
import { assertPermission, SYSTEM_ROLES } from "@/lib/permissions";
import { organizationSchema, type OrganizationInput } from "./schema";

export type Membership = Awaited<ReturnType<typeof findMembership>>;

/** The user's business, role and permissions, or null before onboarding. */
export async function findMembership(userId: string) {
  const own = await withTenant({ userId }, async (tx) => {
    const rows = await tx
      .select()
      .from(memberships)
      .where(eq(memberships.userId, userId))
      .orderBy(asc(memberships.createdAt))
      .limit(1);
    return rows[0];
  });
  if (!own) return null;

  return withTenant({ userId, organizationId: own.organizationId }, async (tx) => {
    const [organization] = await tx
      .select()
      .from(organizations)
      .where(eq(organizations.id, own.organizationId));
    const [role] = await tx.select().from(roles).where(eq(roles.id, own.roleId));
    const granted = await tx
      .select({ permission: rolePermissions.permission })
      .from(rolePermissions)
      .where(eq(rolePermissions.roleId, own.roleId));
    const [branch] = await tx.select().from(branches).where(eq(branches.isDefault, true));
    return {
      organization: organization!,
      branchId: branch!.id,
      roleName: role!.name,
      permissions: new Set(granted.map((g) => g.permission)),
    };
  });
}

export async function createOrganization(userId: string, input: OrganizationInput) {
  const data = organizationSchema.parse(input);
  const organizationId = uuidv7();

  return withTenant({ userId, organizationId }, async (tx) => {
    // Serialises double submits from the same user.
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${userId}))`);
    const existing = await tx.select().from(memberships).where(eq(memberships.userId, userId));
    if (existing.length) return existing[0]!.organizationId;

    await tx.insert(organizations).values({ id: organizationId, ...data });
    const [branch] = await tx
      .insert(branches)
      .values({ organizationId, name: "Main branch", isDefault: true })
      .returning();

    let ownerRoleId = "";
    for (const [name, permissions] of Object.entries(SYSTEM_ROLES)) {
      const [role] = await tx
        .insert(roles)
        .values({ organizationId, name, isSystem: true })
        .returning();
      if (name === "Owner") ownerRoleId = role!.id;
      await tx
        .insert(rolePermissions)
        .values(
          permissions.map((permission) => ({ organizationId, roleId: role!.id, permission })),
        );
    }

    const [membership] = await tx
      .insert(memberships)
      .values({ organizationId, userId, roleId: ownerRoleId })
      .returning();
    await tx
      .insert(membershipBranches)
      .values({ organizationId, membershipId: membership!.id, branchId: branch!.id });
    await tx.insert(auditLogs).values({
      organizationId,
      actorUserId: userId,
      action: "organization.create",
      entityType: "organization",
      entityId: organizationId,
      details: data,
    });
    return organizationId;
  });
}

export async function updateOrganization(userId: string, input: OrganizationInput) {
  const membership = await findMembership(userId);
  if (!membership) throw new Error("No organization");
  assertPermission(membership.permissions, "organization.manage");
  const data = organizationSchema.parse(input);
  const organizationId = membership.organization.id;

  await withTenant({ userId, organizationId }, async (tx) => {
    await tx.update(organizations).set(data).where(eq(organizations.id, organizationId));
    await tx.insert(auditLogs).values({
      organizationId,
      actorUserId: userId,
      action: "organization.update",
      entityType: "organization",
      entityId: organizationId,
      details: data,
    });
  });
}
