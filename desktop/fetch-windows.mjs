// Downloads the PostgreSQL and Microsoft runtime that go inside the Windows installer. Run once before "dist:win".
import { execFileSync } from "node:child_process";
import { mkdirSync, rmSync, writeFileSync } from "node:fs";

const version = "17.12.0-beta.19"; // keep equal to the Mac package in package.json
const folder = "vendor/windows-pg";
rmSync(folder, { recursive: true, force: true });
mkdirSync(folder, { recursive: true });
const name = execFileSync("npm", ["pack", `@embedded-postgres/windows-x64@${version}`], {
  cwd: folder,
  encoding: "utf8",
  shell: process.platform === "win32",
}).trim();
execFileSync("tar", ["-xzf", name], { cwd: folder });
rmSync(`${folder}/${name}`);

const runtime = await fetch("https://aka.ms/vs/17/release/vc_redist.x64.exe");
if (!runtime.ok) throw new Error(`VC++ runtime download failed: ${runtime.status}`);
mkdirSync("vendor/vcredist", { recursive: true });
writeFileSync("vendor/vcredist/vc_redist.x64.exe", Buffer.from(await runtime.arrayBuffer()));
