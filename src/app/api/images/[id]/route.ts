import { z } from "zod";
import { getCtx } from "@/lib/context";
import { getImage } from "@/modules/inventory/service";

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const id = z.uuid().safeParse((await params).id);
  const image = id.success ? await getImage(await getCtx(), id.data) : null;
  if (!image) return new Response(null, { status: 404 });
  return new Response(new Uint8Array(image.data), {
    headers: { "Content-Type": image.mimeType, "Cache-Control": "private, no-cache" },
  });
}
