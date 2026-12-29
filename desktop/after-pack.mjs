// The PostgreSQL package ships each library two or three times. Keep one, link the rest.
import { createHash } from "node:crypto";
import { readdirSync, readFileSync, rmSync, statSync, symlinkSync } from "node:fs";
import path from "node:path";

export default function afterPack({ appOutDir }) {
  const lib = path.join(appOutDir, "BizPilot.app/Contents/Resources/pgsql/lib");
  const kept = new Map();
  // Longest name first, so the real file keeps its full version number.
  for (const name of readdirSync(lib).sort((a, b) => b.length - a.length)) {
    const file = path.join(lib, name);
    if (!statSync(file).isFile()) continue;
    const hash = createHash("sha256").update(readFileSync(file)).digest("hex");
    if (!kept.has(hash)) kept.set(hash, name);
    else {
      rmSync(file);
      symlinkSync(kept.get(hash), file);
    }
  }
}
