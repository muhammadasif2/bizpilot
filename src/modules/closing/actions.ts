"use server";

import { attempt } from "@/lib/action";
import type { ClosingInput } from "./schema";
import * as service from "./service";

export async function saveClosingAction(data: ClosingInput) {
  return attempt((ctx) => service.saveClosing(ctx, data));
}
