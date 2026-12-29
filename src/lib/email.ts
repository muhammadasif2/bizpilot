import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { env } from "./env";

export async function sendEmail(to: string, subject: string, url: string) {
  const { EMAIL_TRANSPORT, EMAIL_FROM, RESEND_API_KEY } = env();
  const text = `${subject}\n\n${url}\n\nIf you did not ask for this, ignore this email.`;

  if (EMAIL_TRANSPORT === "resend") {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${RESEND_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: EMAIL_FROM, to, subject, text }),
    });
    if (!res.ok) throw new Error(`Email send failed: ${res.status}`);
    return;
  }

  const dir = path.join(process.cwd(), ".data", "outbox");
  await mkdir(dir, { recursive: true });
  await writeFile(path.join(dir, `${Date.now()}.json`), JSON.stringify({ to, subject, url }));
  console.info(`[mail] ${subject} for ${to}: ${url}`);
}
