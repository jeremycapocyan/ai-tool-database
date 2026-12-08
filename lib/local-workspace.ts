import { mkdirSync, readFileSync } from "node:fs";
import { readFile, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import type { StaffAuth } from "./staff-auth";
import { json, privateHeaders, WorkspaceError, type Database, type FileBucket, type SqlValue, type Statement, type WorkspaceEnv } from "./workspace-platform";

class LocalStatement implements Statement {
  constructor(private db: DatabaseSync, private query: string, private values: SqlValue[] = []) {}
  bind(...values: SqlValue[]) { return new LocalStatement(this.db, this.query, values); }
  async first<T>() { return (this.db.prepare(this.query).get(...this.values) as T | undefined) ?? null; }
  async all<T>() { return { results: this.db.prepare(this.query).all(...this.values) as T[] }; }
  runSync() { return this.db.prepare(this.query).run(...this.values); }
  async run() { return this.runSync(); }
}

export function sqliteWorkspace(database: DatabaseSync): Database {
  return {
    prepare(query) { return new LocalStatement(database, query); },
    async batch(statements) {
      database.exec("BEGIN IMMEDIATE");
      try {
        const results = statements.map(item => (item as LocalStatement).runSync());
        database.exec("COMMIT");
        return results;
      } catch (error) {
        database.exec("ROLLBACK");
        throw error;
      }
    },
  };
}

export function workspaceSchema(database: DatabaseSync) {
  database.exec("PRAGMA foreign_keys=ON; PRAGMA busy_timeout=5000;");
  database.exec("BEGIN IMMEDIATE");
  try {
    const version = database.prepare("PRAGMA user_version").get()?.user_version;
    if (version === 0) {
      database.exec(readFileSync(path.join(process.cwd(), "drizzle", "0000_client_workspace.sql"), "utf8"));
      database.exec("PRAGMA user_version=1");
    }
    database.exec("COMMIT");
  } catch (error) {
    database.exec("ROLLBACK");
    throw error;
  }
}

const demoAuth: StaffAuth = {
  demo: true,
  async requireStaff(request) {
    const actor = /(?:^|;\s*)centex_demo_staff=([12])(?:;|$)/.exec(request.headers.get("Cookie") || "")?.[1];
    if (!actor) throw new WorkspaceError(401, "Choose a demo staff account.");
    return { id: `demo-${actor}`, email: `staff${actor}@centex.example` };
  },
  async handle(request, action) {
    if (action === "login" && request.method === "GET") {
      const actor = new URL(request.url).searchParams.get("staff") === "2" ? "2" : "1";
      return new Response(null, { status: 303, headers: { ...privateHeaders, Location: "/", "Set-Cookie": `centex_demo_staff=${actor}; HttpOnly; SameSite=Lax; Path=/` } });
    }
    if (action === "logout" && request.method === "POST") return json({ ok: true }, 200, { "Set-Cookie": "centex_demo_staff=; Max-Age=0; HttpOnly; SameSite=Lax; Path=/" });
    throw new WorkspaceError(404, "Unknown demo sign-in action.");
  },
};

let instance: { env: WorkspaceEnv; auth: StaffAuth } | undefined;
export function localWorkspace() {
  if (instance) return instance;
  const root = path.join(process.cwd(), ".centex-client-db-dev");
  const objects = path.join(root, "objects");
  mkdirSync(objects, { recursive: true });
  const db = new DatabaseSync(path.join(root, "workspace.sqlite"));
  workspaceSchema(db);
  const target = (key: string) => {
    if (!/^[a-f\d-]+\/[a-f\d-]+\/[a-f\d-]+$/i.test(key)) throw new Error("Invalid object key");
    return path.join(objects, key.replaceAll("/", "_"));
  };
  const bucket: FileBucket = {
    async put(key, bytes) { await writeFile(target(key), Buffer.from(bytes)); },
    async get(key) {
      try { return { body: new Uint8Array(await readFile(target(key))) }; }
      catch (error) { if ((error as NodeJS.ErrnoException).code === "ENOENT") return null; throw error; }
    },
    async delete(key) { await unlink(target(key)); },
  };
  instance = { env: { DB: sqliteWorkspace(db), CLIENT_FILES: bucket }, auth: demoAuth };
  return instance;
}
