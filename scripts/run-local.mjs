import { spawn } from "node:child_process";
import { createRequire } from "node:module";

const [mode, ...args] = process.argv.slice(2);
if (mode !== "dev" && mode !== "start") throw new Error("Choose dev or start.");
if (args.some(arg => arg.startsWith("--hostname") || arg.startsWith("-H"))) {
  throw new Error("The local database listens only on 127.0.0.1.");
}

const require = createRequire(import.meta.url);
const next = require.resolve("next/dist/bin/next");
const server = spawn(process.execPath, [next, mode, "--hostname", "127.0.0.1", ...args], {
  env: { ...process.env, CENTEX_LOCAL_PREVIEW: "1" },
  stdio: "inherit",
});
server.on("error", error => {
  console.error(error.message);
  process.exitCode = 1;
});
server.on("exit", (code, signal) => {
  process.exitCode = code ?? (signal === "SIGINT" ? 130 : 1);
});
