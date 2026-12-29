import { Suspense } from "react";
import { AuthForm } from "@/components/auth-form";
import { env } from "@/lib/env";

export default function Page() {
  return (
    <Suspense>
      <AuthForm
        mode="register"
        localMail={env().EMAIL_TRANSPORT === "outbox"}
        desktop={env().APP_MODE === "desktop"}
      />
    </Suspense>
  );
}
