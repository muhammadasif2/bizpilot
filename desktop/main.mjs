// Desktop shell: starts a private PostgreSQL and the BizPilot server, then opens one window.
// Everything stays on this computer, in the app's data folder.
import { execFileSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { existsSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:net";
import path from "node:path";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { app, BrowserWindow, dialog, utilityProcess } from "electron";
import pg from "pg";

const data = app.getPath("userData");
const resources = process.resourcesPath;
const pgData = path.join(data, "database");
const bin = (name) => path.join(resources, "pgsql", "bin", name);
// Without a locale, PostgreSQL refuses to start when macOS launches the app from Finder.
const pgEnv = { ...process.env, LC_ALL: "en_US.UTF-8" };
const run = (name, args) => execFileSync(bin(name), args, { env: pgEnv, stdio: "ignore" });

let server;
let databaseRunning = false;
let window;

function secrets() {
  const file = path.join(data, "secrets.json");
  if (!existsSync(file)) {
    const random = () => randomBytes(24).toString("hex");
    const value = { admin: random(), owner: random(), app: random(), auth: random() };
    writeFileSync(file, JSON.stringify(value), { mode: 0o600 });
  }
  return JSON.parse(readFileSync(file, "utf8"));
}

const freePort = (wanted) =>
  new Promise((resolve) => {
    const probe = createServer();
    probe.once("error", () => resolve(freePort(0)));
    probe.listen(wanted, "127.0.0.1", () => {
      const { port } = probe.address();
      probe.close(() => resolve(port));
    });
  });

async function startDatabase(secret) {
  if (!existsSync(path.join(pgData, "PG_VERSION"))) {
    const passwordFile = path.join(data, "initial-password");
    writeFileSync(passwordFile, secret.admin, { mode: 0o600 });
    rmSync(pgData, { recursive: true, force: true }); // left over from an interrupted first start
    run("initdb", [
      "-D",
      pgData,
      "-U",
      "bizadmin",
      "--auth=scram-sha-256",
      "-E",
      "UTF8",
      "--locale=en_US.UTF-8",
      `--pwfile=${passwordFile}`,
    ]);
    rmSync(passwordFile);
  }
  try {
    run("pg_ctl", ["-D", pgData, "-m", "fast", "stop"]); // still running after a crash
  } catch {}
  const port = await freePort(0);
  run("pg_ctl", [
    "-D",
    pgData,
    "-l",
    path.join(data, "database.log"),
    "-o",
    `-p ${port} -h 127.0.0.1 -k ''`,
    "-w",
    "start",
  ]);
  databaseRunning = true;

  const url = (user, password, database) =>
    `postgres://${user}:${password}@127.0.0.1:${port}/${database}`;

  const admin = new pg.Client({ connectionString: url("bizadmin", secret.admin, "postgres") });
  await admin.connect();
  for (const [role, password] of [
    ["bizpilot_owner", secret.owner],
    ["bizpilot_app", secret.app],
  ]) {
    const found = await admin.query("select 1 from pg_roles where rolname = $1", [role]);
    if (!found.rowCount) {
      await admin.query(`create role ${role} login nobypassrls password '${password}'`);
    }
  }
  const found = await admin.query("select 1 from pg_database where datname = 'bizpilot'");
  if (!found.rowCount) await admin.query("create database bizpilot owner bizpilot_owner");
  await admin.end();

  // Runs on every start, so an updated app upgrades the data it already has.
  const owner = new pg.Client({
    connectionString: url("bizpilot_owner", secret.owner, "bizpilot"),
  });
  await owner.connect();
  await migrate(drizzle(owner), { migrationsFolder: path.join(resources, "migrations") });
  await owner.end();

  return url("bizpilot_app", secret.app, "bizpilot");
}

async function startServer(databaseUrl, authSecret) {
  const port = await freePort(47821);
  const address = `http://localhost:${port}`;
  server = utilityProcess.fork(path.join(resources, "server", "server.js"), [], {
    env: {
      ...process.env,
      NODE_ENV: "production",
      HOSTNAME: "127.0.0.1",
      PORT: String(port),
      APP_MODE: "desktop",
      DATABASE_URL: databaseUrl,
      BETTER_AUTH_SECRET: authSecret,
      BETTER_AUTH_URL: address,
      EMAIL_TRANSPORT: "outbox",
      EMAIL_FROM: "BizPilot <no-reply@localhost>",
    },
  });
  for (let attempt = 0; attempt < 120; attempt++) {
    try {
      if ((await fetch(`http://127.0.0.1:${port}/login`)).ok) return address;
    } catch {}
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error("The BizPilot server did not start.");
}

async function start() {
  window = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1024,
    minHeight: 700,
    title: "BizPilot",
    titleBarStyle: process.platform === "darwin" ? "hiddenInset" : "default",
    backgroundColor: "#f7f7fb",
    webPreferences: { contextIsolation: true, sandbox: true, nodeIntegration: false },
  });
  await window.loadURL(
    "data:text/html,<body style='font:18px system-ui;display:grid;place-items:center;height:95vh;color:%237c6cf2'>Starting BizPilot…</body>",
  );
  try {
    const secret = secrets();
    const address = await startServer(await startDatabase(secret), secret.auth);
    // The window only ever shows BizPilot itself.
    window.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
    window.webContents.on("will-navigate", (event, url) => {
      if (new URL(url).origin !== address) event.preventDefault();
    });
    await window.loadURL(address);
  } catch (error) {
    dialog.showErrorBox("BizPilot could not start", `${error.message}\n\nLogs: ${data}`);
    app.quit();
  }
}

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on("second-instance", () => window?.focus());
  app.whenReady().then(start);
  app.on("window-all-closed", () => app.quit());
  app.on("will-quit", () => {
    server?.kill();
    if (databaseRunning) {
      try {
        run("pg_ctl", ["-D", pgData, "-m", "fast", "stop"]);
      } catch {}
    }
  });
}
