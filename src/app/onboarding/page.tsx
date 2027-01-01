import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { AuthCard } from "@/components/auth-card";
import { OrganizationForm } from "@/components/organization-form";
import { requireUser } from "@/lib/context";
import { findMembership } from "@/modules/organization/service";

export default async function Onboarding() {
  const user = await requireUser();
  if (await findMembership(user.id)) redirect("/dashboard");
  const t = await getTranslations("business");
  return (
    <main className="flex min-h-screen items-center justify-center bg-(--card) p-4">
      <AuthCard title={t("setup")}>
        <OrganizationForm />
      </AuthCard>
    </main>
  );
}
