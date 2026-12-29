import { getTranslations } from "next-intl/server";
import { OrganizationForm } from "@/components/organization-form";
import { requireMembership } from "@/lib/context";
import type { OrganizationInput } from "@/modules/organization/schema";

export default async function SettingsPage() {
  const { organization, permissions } = await requireMembership();
  const t = await getTranslations("business");
  const initial = {
    name: organization.name,
    businessType: organization.businessType,
    phone: organization.phone ?? undefined,
  } as OrganizationInput;
  return (
    <div className="card max-w-xl p-6">
      <h2 className="mb-4 font-medium">{t("settings")}</h2>
      <OrganizationForm initial={initial} readOnly={!permissions.has("organization.manage")} />
    </div>
  );
}
