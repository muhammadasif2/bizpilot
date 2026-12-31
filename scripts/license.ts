/*
 * The seller's tool. The private key stays in ~/.bizpilot-license and never enters the project.
 *   npm run license -- keygen
 *   npm run license -- issue <computer code> "<shop name>" [paid until, YYYY-MM-DD]
 */
import { generateKeyPairSync, sign } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import path from "node:path";

const folder = path.join(homedir(), ".bizpilot-license");
const file = path.join(folder, "private.pem");
const [command, machine, shop, until] = process.argv.slice(2);

if (command === "keygen") {
  if (existsSync(file))
    throw new Error(`${file} already exists. Replacing it breaks every sold key.`);
  const { publicKey, privateKey } = generateKeyPairSync("ed25519");
  mkdirSync(folder, { recursive: true, mode: 0o700 });
  writeFileSync(file, privateKey.export({ type: "pkcs8", format: "pem" }), { mode: 0o600 });
  writeFileSync(
    "src/modules/license/public-key.ts",
    `// Made by "npm run license -- keygen". Safe to publish: it can only check keys.\n` +
      `export const PUBLIC_KEY = \`${publicKey.export({ type: "spki", format: "pem" })}\`;\n`,
  );
  console.log(`Private key saved to ${file}. Keep a copy somewhere safe.`);
} else if (command === "issue" && machine && shop) {
  if (until && !/^\d{4}-\d\d-\d\d$/.test(until)) throw new Error("Date must be YYYY-MM-DD");
  const body = Buffer.from(JSON.stringify({ machine, shop, until })).toString("base64url");
  const signature = sign(null, Buffer.from(body), readFileSync(file)).toString("base64url");
  console.log(`${body}.${signature}`);
} else {
  console.log('Usage: keygen | issue <computer code> "<shop name>" [YYYY-MM-DD]');
  process.exitCode = 1;
}
