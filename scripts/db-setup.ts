// Creates the two database roles and the dev and test databases. Safe to re-run.
import pg from "pg";

process.loadEnvFile();

function need(name: string) {
  const value = process.env[name];
  if (!value) throw new Error(`Missing ${name} in .env`);
  return value;
}

const owner = new URL(need("DATABASE_OWNER_URL"));
const app = new URL(need("DATABASE_URL"));
const admin = new pg.Client({ connectionString: need("DATABASE_ADMIN_URL") });
await admin.connect();

for (const url of [owner, app]) {
  const role = admin.escapeIdentifier(url.username);
  const password = admin.escapeLiteral(decodeURIComponent(url.password));
  const found = await admin.query("select 1 from pg_roles where rolname = $1", [url.username]);
  const verb = found.rowCount ? "alter" : "create";
  await admin.query(`${verb} role ${role} login nobypassrls password ${password}`);
}

const base = owner.pathname.slice(1);
for (const name of [base, `${base}_test`]) {
  const found = await admin.query("select 1 from pg_database where datname = $1", [name]);
  if (!found.rowCount) {
    await admin.query(
      `create database ${admin.escapeIdentifier(name)} owner ${admin.escapeIdentifier(owner.username)}`,
    );
  }
  console.log(`database ${name} ready`);
}
await admin.end();
