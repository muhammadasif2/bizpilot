import "server-only";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { findMembership } from "@/modules/organization/service";
import { auth } from "./auth";
import { assertPermission, type Permission } from "./permissions";

export const getUser = cache(async () => {
  const session = await auth.api.getSession({ headers: await headers() });
  return session?.user ?? null;
});

export async function requireUser() {
  return (await getUser()) ?? redirect("/login");
}

/** Every protected page and action starts here. */
export const requireMembership = cache(async () => {
  const user = await requireUser();
  const membership = (await findMembership(user.id)) ?? redirect("/onboarding");
  return { user, ...membership };
});

/** The scope every inventory service needs. */
export async function getCtx() {
  const { user, organization, branchId, permissions } = await requireMembership();
  return { userId: user.id, organizationId: organization.id, branchId, permissions };
}

export async function requireContext(permission: Permission) {
  const context = await requireMembership();
  assertPermission(context.permissions, permission);
  return context;
}
