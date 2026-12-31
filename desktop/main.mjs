// Desktop shell: starts a private PostgreSQL and the BizPilot server, then opens one window.
// Everything stays on this computer, in the app's data folder.
import { execFileSync } from "node:child_process";
import { createHash, randomBytes } from "node:crypto";
import {
  chmodSync,
  cpSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { createServer } from "node:net";
import path from "node:path";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { app, BrowserWindow, dialog, Menu, shell, utilityProcess } from "electron";
import pg from "pg";

const data = app.getPath("userData");
const resources = process.resourcesPath;
const pgData = path.join(data, "database");
const windows = process.platform === "win32";
const bin = (name) => path.join(resources, "pgsql", "bin", windows ? `${name}.exe` : name);
// Without a locale, PostgreSQL refuses to start when macOS launches the app from Finder.
const pgEnv = windows ? process.env : { ...process.env, LC_ALL: "en_US.UTF-8" };
const run = (name, args) => execFileSync(bin(name), args, { env: pgEnv, stdio: "ignore" });

// A copy of everything, made on every quit. A test run keeps its copies inside its own folder.
const backups = process.argv.some((a) => a.startsWith("--user-data-dir"))
  ? path.join(data, "backups")
  : path.join(app.getPath("documents"), "BizPilot Backups");
const restoreRequest = path.join(data, "restore-from");
const KEEP = 7;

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

/** Only call while the database is stopped, so the copy is consistent. One folder per day. */
function backUp() {
  const day = new Date().toLocaleDateString("en-CA");
  const target = path.join(backups, day);
  rmSync(`${target}.part`, { recursive: true, force: true });
  mkdirSync(`${target}.part`, { recursive: true, mode: 0o700 });
  cpSync(pgData, path.join(`${target}.part`, "database"), { recursive: true });
  cpSync(path.join(data, "secrets.json"), path.join(`${target}.part`, "secrets.json"));
  rmSync(target, { recursive: true, force: true });
  renameSync(`${target}.part`, target);
  const old = readdirSync(backups).filter((n) => /^\d{4}-\d\d-\d\d$/.test(n));
  for (const name of old.sort().slice(0, -KEEP)) {
    rmSync(path.join(backups, name), { recursive: true, force: true });
  }
}

/** Puts a chosen backup in place before the database starts. The current data is set aside. */
function restoreIfAsked() {
  if (!existsSync(restoreRequest)) return;
  const from = readFileSync(restoreRequest, "utf8");
  rmSync(restoreRequest);
  // Copy first, swap afterwards: if copying fails, the current data is still in place.
  const incoming = `${pgData}-incoming`;
  rmSync(incoming, { recursive: true, force: true });
  cpSync(path.join(from, "database"), incoming, { recursive: true });
  chmodSync(incoming, 0o700); // PostgreSQL refuses a data folder others can read
  if (existsSync(pgData)) renameSync(pgData, `${pgData}-before-restore-${Date.now()}`);
  renameSync(incoming, pgData);
  cpSync(path.join(from, "secrets.json"), path.join(data, "secrets.json"));
  rmSync(path.join(pgData, "postmaster.pid"), { force: true });
}

async function chooseRestore() {
  const picked = await dialog.showOpenDialog(window, {
    title: "Choose a backup folder",
    defaultPath: backups,
    properties: ["openDirectory"],
  });
  const folder = picked.filePaths[0];
  if (!folder) return;
  if (!existsSync(path.join(folder, "database", "PG_VERSION"))) {
    return dialog.showErrorBox(
      "Not a BizPilot backup",
      "Choose a dated folder such as 2026-01-31.",
    );
  }
  const answer = await dialog.showMessageBox(window, {
    type: "warning",
    buttons: ["Cancel", "Restore and restart"],
    defaultId: 0,
    cancelId: 0,
    message: `Restore the backup "${path.basename(folder)}"?`,
    detail: "Everything entered after that backup disappears from the app.",
  });
  if (answer.response !== 1) return;
  writeFileSync(restoreRequest, folder);
  app.relaunch();
  app.quit();
}

function buildMenu() {
  Menu.setApplicationMenu(
    Menu.buildFromTemplate([
      { role: windows ? "fileMenu" : "appMenu" },
      {
        label: "Backup",
        submenu: [
          {
            label: "Open backup folder",
            click: () => {
              mkdirSync(backups, { recursive: true });
              shell.openPath(backups);
            },
          },
          { label: "Restore a backup…", click: chooseRestore },
        ],
      },
      { role: "editMenu" },
      { role: "viewMenu" },
      { role: "windowMenu" },
    ]),
  );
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

/** A short code naming this computer, so an activation key works only here. */
function machineCode() {
  const [command, args] = windows
    ? ["reg", ["query", "HKLM\\SOFTWARE\\Microsoft\\Cryptography", "/v", "MachineGuid"]]
    : ["ioreg", ["-rd1", "-c", "IOPlatformExpertDevice"]];
  const output = execFileSync(command, args, { encoding: "utf8" });
  const id = output.match(
    windows ? /MachineGuid\s+REG_SZ\s+(\S+)/ : /IOPlatformUUID" = "([^"]+)"/,
  )[1];
  const hash = createHash("sha256").update(id).digest("hex").slice(0, 16).toUpperCase();
  return hash.match(/.{4}/g).join("-");
}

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
      windows ? "--locale=C" : "--locale=en_US.UTF-8", // Windows has other locale names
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
    // Windows has no socket folder to switch off.
    windows ? `-p ${port} -h 127.0.0.1` : `-p ${port} -h 127.0.0.1 -k ''`,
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
      LICENSE_FILE: path.join(data, "license.key"),
      MACHINE_CODE: machineCode(),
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
    backgroundColor: "#f3f3f3",
    webPreferences: { contextIsolation: true, sandbox: true, nodeIntegration: false },
  });
  await window.loadURL(
    "data:text/html,<body style='font:18px system-ui;display:grid;place-items:center;height:95vh;color:%237c6cf2'>Starting BizPilot…</body>",
  );
  buildMenu();
  try {
    restoreIfAsked();
    const secret = secrets();
    const address = await startServer(await startDatabase(secret), secret.auth);
    // The window only ever shows BizPilot itself. WhatsApp links open in the user's browser.
    window.webContents.setWindowOpenHandler(({ url }) => {
      if (url.startsWith("https://wa.me/")) shell.openExternal(url);
      return { action: "deny" };
    });
    window.webContents.on("will-navigate", (event, url) => {
      if (new URL(url).origin !== address) event.preventDefault();
    });
    await window.loadURL(address);
  } catch (error) {
    // The bundled PostgreSQL needs Microsoft's runtime, which a fresh Windows PC may not have.
    const hint = windows
      ? '\n\nIf this is a new computer, install "Microsoft Visual C++ Redistributable (x64)" and open BizPilot again.'
      : "";
    dialog.showErrorBox("BizPilot could not start", `${error.message}${hint}\n\nLogs: ${data}`);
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
        backUp();
      } catch (error) {
        dialog.showErrorBox("Backup was not made", error.message);
      }
    }
  });
}
