"use server";

import { cookies } from "next/headers";

export async function setPreference(key: "locale" | "theme", value: string) {
  const allowed = { locale: ["en", "ur"], theme: ["light", "dark"] };
  if (!allowed[key]?.includes(value)) return;
  (await cookies()).set(key, value, { maxAge: 60 * 60 * 24 * 365, sameSite: "lax", path: "/" });
}
