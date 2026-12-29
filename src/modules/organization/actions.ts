"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/context";
import type { OrganizationInput } from "./schema";
import { createOrganization, updateOrganization } from "./service";

// Both services validate input and check permissions themselves.
export async function createOrganizationAction(input: OrganizationInput) {
  const user = await requireUser();
  await createOrganization(user.id, input);
  redirect("/dashboard");
}

export async function updateOrganizationAction(input: OrganizationInput) {
  const user = await requireUser();
  await updateOrganization(user.id, input);
  revalidatePath("/", "layout");
}
