import { sign } from "node:crypto";
import { v7 as uuidv7 } from "uuid";
import { describe, expect, it, vi } from "vitest";
import { auth } from "@/lib/auth";
import { today } from "@/lib/documents";
import { resetPassword } from "@/modules/license/service";

// Set before the imports run. The test signs with its own key pair, not the seller's.
const keys = await vi.hoisted(async () => {
  process.env.APP_MODE = "desktop";
  process.env.MACHINE_CODE = "TEST-TEST-TEST-TEST";
  const { generateKeyPairSync } = await import("node:crypto");
  return generateKeyPairSync("ed25519");
});
vi.mock("@/modules/license/public-key", () => ({
  PUBLIC_KEY: keys.publicKey.export({ type: "spki", format: "pem" }),
}));

function resetKey(email: string) {
  const data = { machine: "TEST-TEST-TEST-TEST", reset: email, until: today() };
  const body = Buffer.from(JSON.stringify(data)).toString("base64url");
  return `${body}.${sign(null, Buffer.from(body), keys.privateKey).toString("base64url")}`;
}

describe("password reset on the desktop app", () => {
  it("changes the password only with a key for that account", async () => {
    const email = `${uuidv7()}@example.test`;
    const before = `Old-${uuidv7()}`;
    const after = `New-${uuidv7()}`;
    await auth.api.signUpEmail({ body: { name: "Owner", email, password: before } });
    const signIn = (password: string) => auth.api.signInEmail({ body: { email, password } });

    const wrong = { email, password: after, key: resetKey("someone@else.test") };
    await expect(resetPassword(wrong)).rejects.toMatchObject({ code: "BAD_KEY" });
    await signIn(before);

    await resetPassword({ email, password: after, key: resetKey(email) });
    await signIn(after);
    await expect(signIn(before)).rejects.toThrow();
  });
});
