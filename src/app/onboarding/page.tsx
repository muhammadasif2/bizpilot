import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { OrganizationForm } from "@/components/organization-form";
import { requireUser } from "@/lib/context";
import { findMembership } from "@/modules/organization/service";

export default async function Onboarding() {
  const user = await requireUser();
  if (await findMembership(user.id)) redirect("/dashboard");
  const t = await getTranslations("business");
  return (
    <main className="flex min-h-screen items-center justify-center p-4">
      <div className="card w-[440px] max-w-full p-8">
        <h1 className="mb-6 text-xl font-semibold">{t("setup")}</h1>
        <OrganizationForm />
      </div>
    </main>
  );
}
