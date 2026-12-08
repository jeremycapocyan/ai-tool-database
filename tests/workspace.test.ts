import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { workspaceApi } from "../lib/workspace-api";
import { workspaceSchema, sqliteWorkspace } from "../lib/local-workspace";
import { json, WorkspaceError, type FileBucket, type WorkspaceEnv } from "../lib/workspace-platform";
import type { StaffAuth } from "../lib/staff-auth";

const origin = "https://workspace.example";
const staff1 = "first@centex.example";
const staff2 = "second@centex.example";
function fixture() {
  const db = new DatabaseSync(":memory:");
  workspaceSchema(db);
  const files = new Map<string, ArrayBuffer>();
  const bucket: FileBucket = {
    async put(key, bytes) { files.set(key, bytes); },
    async get(key) { return files.has(key) ? { body: files.get(key)! } : null; },
    async delete(key) { files.delete(key); },
  };
  return { db, env: { DB: sqliteWorkspace(db), CLIENT_FILES: bucket, SITE_ORIGIN: origin } as WorkspaceEnv };
}
const fakeAuth: StaffAuth = {
  async requireStaff(request) {
    const email = request.headers.get("x-test-staff");
    if (email !== staff1 && email !== staff2) throw new WorkspaceError(401, "Sign in.");
    return { id: email, email };
  },
  async handle() { return json({ error: "Fixture auth" }, 404); },
};
function request(path: string, method = "GET", body?: unknown, actor: string | null = staff1, from = origin) {
  return new Request(`${origin}${path}`, { method, headers: { Origin: from, ...(actor ? { "x-test-staff": actor } : {}), ...(body instanceof FormData || !body ? {} : { "Content-Type": "application/json" }) }, body: body instanceof FormData ? body : body ? JSON.stringify(body) : undefined });
}
const profile = { line: "personal", product: "Homeowners", state: "TX", premium: "2400", fees: "0", months: "12", notes: "" };
const policyData = { title: "2027 homeowners renewal", profile, effectiveDate: "2027-02-01", expirationDate: "2028-02-01" };

test("two staff share durable records and nested routes enforce client and policy scope", async () => {
  const { db, env } = fixture();
  const call = (path: string, method = "GET", data?: unknown, actor: string | null = staff1) => workspaceApi(request(path, method, data, actor), env, fakeAuth);
  async function ok(path: string, method = "GET", data?: unknown, actor = staff1) {
    const response = await call(path, method, data, actor);
    assert(response.ok, `${method} ${path} returned ${response.status}: ${await response.clone().text()}`);
    return response.json();
  }
  try {
    assert.equal((await call("/api/clients", "GET", undefined, null)).status, 401);
    assert.equal((await workspaceApi(request("/api/clients", "POST", { name: "External" }, staff1, "https://other.example"), env, fakeAuth)).status, 403);
    const first = await ok("/api/clients", "POST", { name: "Fictional Alice" });
    const second = await ok("/api/clients", "POST", { name: "Fictional Baker LLC" }, staff2);
    await ok(`/api/clients/${first.id}`, "PATCH", { name: first.name, contact: "Morgan", email: "morgan@example.test" }, staff2);
    assert.equal((await ok("/api/clients?q=morgan")).length, 1);
    const c1 = `/api/clients/${first.id}`, c2 = `/api/clients/${second.id}`;
    const policy1 = await ok(`${c1}/policies`, "POST", policyData);
    const policy2 = await ok(`${c2}/policies`, "POST", policyData, staff2);
    const p1 = `${c1}/policies/${policy1.id}`, p2 = `${c2}/policies/${policy2.id}`;
    const form = new FormData();
    const original = "Insurance Quote\nCarrier: Travelers\nTerm premium: $1,950.00\nClientAOnlyMarker";
    form.set("file", new File([original], "home-quote.txt"));
    form.set("kind", "Quote");
    form.set("text", `[Page 1]\n${original}`);
    form.set("pages", "1");
    const file = await ok(`${p1}/files`, "POST", form);
    assert(file.fields.some((field: { label: string; page: number }) => field.label === "Term premium" && field.page === 1));
    const download = await call(`${p1}/files/${file.id}`, "GET", undefined, staff2);
    assert.equal(await download.text(), original);
    assert.match(download.headers.get("Content-Disposition") || "", /^attachment/);
    assert.match(download.headers.get("Cache-Control") || "", /no-store/);
    assert.equal((await call(`${p1}/files/${file.id}`, "GET", undefined, null)).status, 401);
    assert.equal((await call(`${p2}/files/${file.id}`)).status, 404);
    assert.equal((await call(`${c2}/policies/${policy1.id}`)).status, 404);
    const quote = { carrier: "Travelers", premium: 1950, fees: 0, months: 12, comparable: true, deductible: "", fileId: file.id };
    assert.equal((await call(`${p2}/quotes`, "POST", quote)).status, 404);
    const saved = await ok(`${p1}/quotes`, "POST", quote, staff2);
    assert.equal((await call(`${p2}/quotes/${saved.id}`, "PATCH", quote)).status, 404);
    await ok(`${p1}/quotes/${saved.id}`, "PATCH", { ...quote, premium: 1995 }, staff2);
    assert.equal((await ok(p1)).quotes[0].premium, 1995);
    await ok(p1, "PATCH", { ...policyData, profile: { ...profile, premium: "2600" } });
    assert.equal((await ok(p1)).quotes[0].comparable, false);
    assert((await ok(c1)).activity.some((entry: { actor: string }) => entry.actor === staff2));
    await ok(`${c1}/archive`, "PATCH", { archived: true });
    assert.equal((await ok("/api/clients?archived=1"))[0].id, first.id);
    assert.equal((await call(p1, "PATCH", policyData)).status, 409);
    assert.equal((await ok(p1, "GET", undefined, staff2)).quotes[0].premium, 1995);
    await ok(`${c1}/archive`, "PATCH", { archived: false });
    assert.equal((await ok(c1)).client.archivedAt, null);
  } finally { db.close(); }
});

test("the standalone database has no chat routes or conversation payloads", async () => {
  const { db, env } = fixture();
  const call = (path: string, method = "GET", data?: unknown) => workspaceApi(request(path, method, data), env, fakeAuth);
  try {
    const created = await call("/api/clients", "POST", { name: "Fictional Database Client" });
    assert.equal(created.status, 201);
    const client = await created.json();
    const endpoint = `/api/clients/${client.id}`;
    const session = await (await call("/api/session")).json();
    assert.deepEqual(session, { email: staff1, local: false });
    assert.deepEqual(Object.keys(await (await call(endpoint)).json()).sort(), ["activity", "client", "policies"]);
    assert.equal((await call("/api/chat", "POST", { message: "Insurance" })).status, 404);
    assert.equal((await call(`${endpoint}/conversations`, "POST", { policyId: null })).status, 404);
    assert.equal((await call(`${endpoint}/conversations/${crypto.randomUUID()}`)).status, 404);
    assert.equal(db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='conversations'").get(), undefined);
  } finally { db.close(); }
});

test("WorkOS callback verifies state and an active membership, and revocation invalidates a saved session", async () => {
  const { db, env } = fixture();
  Object.assign(env, { WORKOS_API_KEY: "mock-only-key", WORKOS_CLIENT_ID: "client_test", WORKOS_ORGANIZATION_ID: "org_test" });
  const originalFetch = globalThis.fetch;
  let active = true, calls = 0;
  const member = () => ({ id: "om_TEST", status: active ? "active" : "inactive", user_id: "user_test", organization_id: "org_test" });
  globalThis.fetch = async (input) => {
    calls++;
    const url = new URL(String(input));
    if (url.pathname.endsWith("authenticate")) return Response.json({ user: { id: "user_test", email: staff1, email_verified: true }, organization_id: "org_test" });
    if (url.pathname.endsWith("organization_memberships")) return Response.json({ data: [member()] });
    if (url.pathname.endsWith("om_TEST")) return Response.json(member());
    return Response.json({}, { status: 404 });
  };
  try {
    const login = await workspaceApi(request("/api/auth/login", "GET", undefined, null), env);
    assert.equal(login.status, 303);
    const state = new URL(login.headers.get("Location")!).searchParams.get("state");
    const flow = login.headers.getSetCookie()[0].split(";")[0];
    const bad = await workspaceApi(new Request(`${origin}/api/auth/callback?code=example&state=wrong`, { headers: { Cookie: flow } }), env);
    assert.match(bad.headers.get("Location") || "", /failed/);
    assert.equal(calls, 0);
    const callback = await workspaceApi(new Request(`${origin}/api/auth/callback?code=example&state=${state}`, { headers: { Cookie: flow } }), env);
    assert.equal(callback.headers.get("Location"), "/");
    const cookie = callback.headers.getSetCookie().find(value => value.startsWith("__Host-centex-session="))!;
    assert.match(cookie, /HttpOnly; Secure; SameSite=Lax/);
    const authenticated = () => new Request(`${origin}/api/clients`, { headers: { Cookie: cookie.split(";")[0] } });
    assert.equal((await workspaceApi(authenticated(), env)).status, 200);
    active = false;
    assert.equal((await workspaceApi(authenticated(), env)).status, 403);
    assert.equal((await workspaceApi(authenticated(), env)).status, 401);
  } finally { globalThis.fetch = originalFetch; db.close(); }
});
