import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import { createServer } from "node:net";
import { setTimeout as delay } from "node:timers/promises";
import { fileURLToPath } from "node:url";

const [mode, ...options] = process.argv.slice(2);
const open = options.includes("--open");
const args = options.filter(arg => arg !== "--open");
if (mode !== "dev" && mode !== "start") throw new Error("Choose dev or start.");
if (args.some(arg => arg.startsWith("--hostname") || arg.startsWith("-H"))) {
  throw new Error("The local database listens only on 127.0.0.1.");
}
if (open && (process.platform !== "win32" || args.length)) {
  throw new Error("Use --open on Windows without additional server arguments.");
}

const host = "127.0.0.1";
const defaultPort = 3000;
const localUrl = port => `http://${host}:${port}`;

async function databaseReady(port) {
  try {
    const response = await fetch(`${localUrl(port)}/api/session`, {
      cache: "no-store",
      redirect: "manual",
      signal: AbortSignal.timeout(10_000),
    });
    return response.ok && (await response.json()).local === true;
  } catch { return false; }
}

async function availablePort(preferredPort) {
  function findPort(port) {
    return new Promise((resolve, reject) => {
      const listener = createServer();
      listener.once("error", reject);
      listener.once("listening", () => {
        const boundPort = listener.address().port;
        listener.close(error => error ? reject(error) : resolve(boundPort));
      });
      listener.listen(port, host);
    });
  }
  try { return await findPort(preferredPort); }
  catch (error) {
    if (error.code !== "EADDRINUSE" && error.code !== "EACCES") throw error;
    return findPort(0);
  }
}

function openDatabase(port) {
  console.log(`Open ${localUrl(port)} in your browser.`);
  const browser = spawn("explorer.exe", [localUrl(port)], { stdio: "ignore" });
  browser.on("error", error => console.error(`Could not open the browser. ${error.message}`));
}

if (open && await databaseReady(defaultPort)) {
  openDatabase(defaultPort);
} else {
  const port = open ? await availablePort(defaultPort) : null;
  const require = createRequire(import.meta.url);
  const next = require.resolve("next/dist/bin/next");
  const server = spawn(process.execPath, [next, mode, "--hostname", host, ...(port ? ["--port", String(port)] : args)], {
    cwd: fileURLToPath(new URL("../", import.meta.url)),
    env: { ...process.env, CENTEX_LOCAL_PREVIEW: "1" },
    stdio: "inherit",
  });
  const waiting = new AbortController();
  server.on("error", error => {
    waiting.abort();
    console.error(error.message);
    process.exitCode = 1;
  });
  server.on("exit", (code, signal) => {
    waiting.abort();
    process.exitCode = code ?? (signal === "SIGINT" ? 130 : 1);
  });

  if (port) {
    const deadline = Date.now() + 90_000;
    while (!waiting.signal.aborted && Date.now() < deadline) {
      if (await databaseReady(port)) {
        openDatabase(port);
        break;
      }
      await delay(500, undefined, { signal: waiting.signal }).catch(() => {});
    }
    if (!waiting.signal.aborted && Date.now() >= deadline) {
      console.error(`The database is still starting. Once the server is ready, open ${localUrl(port)}.`);
    }
  }
}
