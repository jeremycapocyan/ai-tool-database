import { ClientStore } from "./client-store";
import { workosAuth, type StaffAuth } from "./staff-auth";
import { json, privateHeaders, WorkspaceError, type WorkspaceEnv } from "./workspace-platform";
import { maxFileSize } from "./workspace-types";

const idPattern = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;

function requireId(value: unknown) {
  if (typeof value !== "string" || !idPattern.test(value)) throw new WorkspaceError(404, "This record was not found in the selected client or policy.");
  return value;
}
async function readBytes(request: Request, limit: number) {
  if (Number(request.headers.get("Content-Length")) > limit) throw new WorkspaceError(413, "This request is too large.");
  const reader = request.body?.getReader();
  const chunks: Uint8Array[] = [];
  let count = 0;
  if (reader) {
    while (true) {
      const part = await reader.read();
      if (part.done) break;
      count += part.value.byteLength;
      if (count > limit) { await reader.cancel(); throw new WorkspaceError(413, "This request is too large."); }
      chunks.push(part.value);
    }
  }
  const bytes = new Uint8Array(count);
  let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
  return bytes.buffer;
}
async function body(request: Request) {
  if (!request.headers.get("Content-Type")?.startsWith("application/json")) throw new WorkspaceError(415, "Send a JSON request.");
  const data = await readBytes(request, 24000);
  try {
    const value: unknown = JSON.parse(new TextDecoder().decode(data));
    if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error();
    return value as Record<string, unknown>;
  } catch { throw new WorkspaceError(400, "Enter valid request details."); }
}

export async function workspaceApi(request: Request, env: WorkspaceEnv, authOverride?: StaffAuth): Promise<Response> {
  const url = new URL(request.url);
  const path = url.pathname.split("/").filter(Boolean);
  const [prefix, resource, clientId, sub, recordId, nested, itemId] = path;
  const method = request.method;
  try {
    if (prefix !== "api" || path.length > 7) throw new WorkspaceError(404, "Endpoint not found.");
    if (method !== "GET" && method !== "HEAD" && request.headers.get("Origin") !== (env.SITE_ORIGIN || url.origin)) throw new WorkspaceError(403, "Request origin is not allowed.");
    if (!env.DB || !env.CLIENT_FILES) throw new WorkspaceError(503, "Client storage has not been configured.");
    const auth = authOverride || workosAuth(env.DB, env);
    if (resource === "auth" && path.length === 3) return await auth.handle(request, clientId);
    const staff = await auth.requireStaff(request);
    if (resource === "session" && path.length === 2 && method === "GET") return json({ email: staff.email, demo: !!auth.demo });
    const store = new ClientStore(env.DB, env.CLIENT_FILES, staff);
    if (resource === "clients") {
      if (path.length === 2 && method === "GET") {
        const offset = Number(url.searchParams.get("offset") || 0);
        if (!Number.isSafeInteger(offset) || offset < 0) throw new WorkspaceError(400, "Invalid client page.");
        return json(await store.clients((url.searchParams.get("q") || "").trim().slice(0, 100), url.searchParams.get("archived") === "1", offset));
      }
      if (path.length === 2 && method === "POST") return json(await store.saveClient(await body(request)), 201);
      requireId(clientId);
      if (path.length === 3 && method === "GET") return json(await store.detail(clientId));
      if (path.length === 3 && method === "PATCH") return json(await store.saveClient(await body(request), clientId));
      if (sub === "archive" && path.length === 4 && method === "PATCH") {
        const input = await body(request);
        if (typeof input.archived !== "boolean") throw new WorkspaceError(400, "Select archive or restore.");
        return json(await store.archive(clientId, input.archived));
      }
      if (sub === "policies") {
        if (path.length === 4 && method === "POST") return json(await store.savePolicy(clientId, await body(request)), 201);
        requireId(recordId);
        if (path.length === 5 && method === "GET") return json(await store.policyDetail(clientId, recordId));
        if (path.length === 5 && method === "PATCH") return json(await store.savePolicy(clientId, await body(request), recordId));
        if (nested === "quotes" && ((path.length === 6 && method === "POST") || (path.length === 7 && method === "PATCH"))) return json(await store.saveQuote(clientId, recordId, await body(request), itemId ? requireId(itemId) : undefined), itemId ? 200 : 201);
        if (nested === "files" && path.length === 6 && method === "POST") {
          const type = request.headers.get("Content-Type") || "";
          if (!type.startsWith("multipart/form-data;")) throw new WorkspaceError(415, "Choose a file to upload.");
          await store.policy(await store.client(clientId, true), recordId);
          const bytes = await readBytes(request, maxFileSize + 650000);
          const form = await new Response(bytes, { headers: { "Content-Type": type } }).formData().catch(() => null);
          if (!form) throw new WorkspaceError(400, "The upload could not be read.");
          return json(await store.upload(clientId, recordId, form), 201);
        }
        if (nested === "files" && path.length === 7 && method === "GET") {
          const file = await store.download(clientId, recordId, requireId(itemId));
          const filename = encodeURIComponent(file.name.replace(/[\uD800-\uDFFF]/g, "_")).replace(/['()*]/g, ch => `%${ch.charCodeAt(0).toString(16)}`);
          return new Response(file.body, { headers: { ...privateHeaders, "Content-Type": "application/octet-stream", "Content-Disposition": `attachment; filename*=UTF-8''${filename}`, "Content-Length": String(file.size) } });
        }
      }
    }
    throw new WorkspaceError(404, "Endpoint not found.");
  } catch (error) {
    if (error instanceof WorkspaceError) return json({ error: error.message, ...(resource === "session" && authOverride?.demo ? { demo: true } : {}) }, error.status);
    return json({ error: "The workspace could not complete this request. Try again shortly." }, 503);
  }
}
