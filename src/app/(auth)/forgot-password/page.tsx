import { Suspense } from "react";
import { AuthForm } from "@/components/auth-form";
import { PasswordReset } from "@/components/password-reset";
import { env } from "@/lib/env";

export default function Page() {
  const { APP_MODE, MACHINE_CODE } = env();
  if (APP_MODE === "desktop" && MACHINE_CODE) return <PasswordReset machine={MACHINE_CODE} />;
  return (
    <Suspense>
      <AuthForm
        mode="forgot"
        localMail={env().EMAIL_TRANSPORT === "outbox"}
        desktop={env().APP_MODE === "desktop"}
      />
    </Suspense>
  );
}
