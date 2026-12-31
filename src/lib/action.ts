import "server-only";
import { revalidatePath } from "next/cache";
import { getCtx } from "./context";
import { AppError, isUniqueViolation } from "./errors";
import { assertLicensed } from "@/modules/license/service";

/** Runs a server action. Production builds hide thrown messages, so expected failures are codes. */
export async function attempt<T>(run: (ctx: Awaited<ReturnType<typeof getCtx>>) => Promise<T>) {
  const ctx = await getCtx();
  try {
    await assertLicensed(ctx); // every change to business records comes through here
    const data = await run(ctx);
    revalidatePath("/", "layout");
    return { data, error: undefined };
  } catch (error) {
    if (error instanceof AppError) return { error: error.code, row: error.row };
    if (isUniqueViolation(error)) return { error: "DUPLICATE" as const };
    throw error;
  }
}
