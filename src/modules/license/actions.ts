"use server";

import { revalidatePath } from "next/cache";
import { getCtx } from "@/lib/context";
import { AppError } from "@/lib/errors";
import { activate, resetPassword } from "./service";

// Not wrapped in attempt(): activating must work after the trial has ended.
export async function activateAction(key: string) {
  try {
    await activate(await getCtx(), String(key).slice(0, 2000));
    revalidatePath("/", "layout");
    return {};
  } catch (error) {
    if (error instanceof AppError) return { error: error.code };
    throw error;
  }
}

export async function resetPasswordAction(input: Parameters<typeof resetPassword>[0]) {
  try {
    await resetPassword(input);
    return {};
  } catch (error) {
    if (error instanceof AppError) return { error: error.code };
    throw error;
  }
}
