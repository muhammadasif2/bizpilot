import { getTranslations } from "next-intl/server";
import { AccountForm } from "@/components/account-form";
import { LicenseCard } from "@/components/license-card";
import { OrganizationForm } from "@/components/organization-form";
import { getCtx, requireMembership } from "@/lib/context";
import { licenseStatus } from "@/modules/license/service";
import type { OrganizationInput } from "@/modules/organization/schema";

export default async function SettingsPage() {
  const { user, organization, permissions } = await requireMembership();
  const t = await getTranslations("business");
  const license = await licenseStatus(await getCtx());
  const initial = {
    name: organization.name,
    businessType: organization.businessType,
    phone: organization.phone ?? undefined,
  } as OrganizationInput;
  return (
    <>
      <div className="card max-w-xl p-6">
        <h2 className="mb-4 font-medium">{t("settings")}</h2>
        <OrganizationForm initial={initial} readOnly={!permissions.has("organization.manage")} />
      </div>
      <div className="card mt-4 max-w-xl p-6">
        <AccountForm name={user.name} />
      </div>
      {license.machine && <LicenseCard status={license} machine={license.machine} />}
    </>
  );
}
