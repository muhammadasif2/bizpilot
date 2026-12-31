// The PostgreSQL package ships each library two or three times. Keep one, link the rest.
import { createHash } from "node:crypto";
import {
  cpSync,
  lstatSync,
  readdirSync,
  readFileSync,
  realpathSync,
  rmSync,
  statSync,
  symlinkSync,
} from "node:fs";
import path from "node:path";

/** Windows installers cannot carry links, and the Mac-only image library is of no use there. */
function prepareForWindows(server) {
  const links = path.join(server, ".next", "node_modules");
  for (const name of readdirSync(links)) {
    const link = path.join(links, name);
    if (!lstatSync(link).isSymbolicLink()) continue;
    const target = realpathSync(link); // fails the build if the link points nowhere
    rmSync(link);
    cpSync(target, link, { recursive: true, dereference: true });
  }
  rmSync(path.join(server, "node_modules", "@img"), { recursive: true, force: true });
}

export default function afterPack({ appOutDir, electronPlatformName }) {
  if (electronPlatformName === "win32") {
    return prepareForWindows(path.join(appOutDir, "resources", "server"));
  }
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
