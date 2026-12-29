import { execFileSync } from "node:child_process";
import { pointAtTestDatabase } from "../test-env";

export default function setup() {
  pointAtTestDatabase();
  execFileSync(process.execPath, ["scripts/db-migrate.ts"], { stdio: "inherit", env: process.env });
}
