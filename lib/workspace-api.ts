import { guidedReply, inScope } from "./advisor";
import { ClientStore } from "./client-store";
import { emptyProfile, extractFields, type Doc, type Message, type Profile } from "./insurance";
import { chatResponse } from "./server";
import { workosAuth, type StaffAuth } from "./staff-auth";
import { json, privateHeaders, WorkspaceError, type WorkspaceEnv } from "./workspace-platform";
import { maxFileSize } from "./workspace-types";

const idPattern = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
const reviewIntent = /\b(?:my|our|this|the|those|these|uploaded|current|attached|saved)\s+(?:(?:insurance|carrier|renewal|policy)\s+)?(?:quotes?|files?|documents?|policy|policies|renewal|declarations?)\b|\b(?:review|analy[sz]e|compare|summarize|check)\b.{0,70}\b(?:quotes?|files?|documents?|policy|policies|renewal|declarations?)\b|\bwhich (?:quote|policy)\b/i;

function clientGuidance(question: string, profile: Profile, history: Message[]) {
  if (/\bdeductible\b|\bbinder\b|\binvoice\b|\bdeclarations?\b|\b(?:general|professional) liability\b|\bworkers.?\s*comp\b|\bflood\b|\bclaim\b/i.test(question) || !inScope(question, history)) {
    return guidedReply(question, [], profile, history);
  }
  if (/\b(quotes?|renewals?|premiums?|pricing|shop|compare)\b/i.test(question)) {
    return "I’d start with the coverage type, risk location, effective date, and any required limits. Use the current declarations to match limits, deductibles, endorsements, and exclusions across quotes. Ask for the total premium including fees over the same term.\n\nFor personal lines, confirm the property, vehicles, drivers, or household details relevant to the coverage. For commercial lines, confirm operations, locations, prior losses, and rating information such as payroll or revenue.\n\nWhich line are you quoting? Select a policy or renewal to review the client’s saved files or actual prices.";
  }
  return "Which coverage are you working on? Tell me what the client needs to protect and any limits or deductibles they must meet. Select a policy or renewal whenever you’re ready to review its saved files or quotes.";
}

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

async function sendMessage(request: Request, env: WorkspaceEnv, store: ClientStore, auth: StaffAuth, staffId: string, clientId: string, conversationId: string) {
  const input = await body(request);
  const requestId = requireId(input.id);
  const question = typeof input.question === "string" ? input.question.trim() : "";
  if (!question || question.length > 6000) throw new WorkspaceError(400, "Enter an insurance question of up to 6,000 characters.");
  const client = await store.client(clientId, true);
  const conversation = await store.conversation(clientId, conversationId);
  const existing = await store.turn(clientId, conversationId, requestId);
  if (existing) {
    if (existing.question !== question) throw new WorkspaceError(409, "This request ID already belongs to a different question.");
    return json({ turn: existing, conversation });
  }
  if (input.revision !== conversation.revision) throw new WorkspaceError(409, "This conversation has new messages. Reload it and try again.");
  if (!conversation.policyId && reviewIntent.test(question)) throw new WorkspaceError(422, "Select a policy or renewal before reviewing its files or quotes.");

  const policy = conversation.policyId ? await store.policy(client, conversation.policyId) : null;
  const [uploaded, quotes, previous] = await Promise.all([
    policy ? store.files(clientId, policy.id) : [],
    policy ? store.quotes(clientId, policy.id) : [],
    store.turns(clientId, conversation.id, 5),
  ]);
  const profile = policy?.profile || { ...emptyProfile, insured: client.name, state: "" };
  const history: Message[] = previous.flatMap(turn => [{ role: "user", content: turn.question }, { role: "assistant", content: turn.answer }]);
  // Current uploads can be shared for this send. Historical local-only answers and
  // earlier document-assisted answers stay out of the provider request by default.
  const aiHistory: Message[] = previous.filter(turn => !turn.sensitiveContext).flatMap(turn => [
    { role: "user", content: turn.question }, { role: "assistant", content: turn.answer.slice(0, 6000) },
  ]);
  const consent = input.documentConsent === true;
  const files = uploaded.filter(file => file.text);
  const docs: Doc[] = files.map(file => ({ ...file, fields: extractFields(file.text) }));
  const keepFileReviewLocal = !!files.length && !consent && reviewIntent.test(question);
  const aiEnabled = !!env.OPENAI_API_KEY && !auth.demo && input.guided !== true && !keepFileReviewLocal;
  let answer = "", mode = "guided", warning: string | undefined;
  if (aiEnabled) {
    let remaining = 60000;
    const documents = consent ? files.slice(0, 10).flatMap(file => {
      if (!remaining) return [];
      const text = file.text.slice(0, remaining);
      remaining -= text.length;
      return [{ name: file.name, kind: file.kind, text }];
    }) : [];
    const clipped = consent && (files.length !== documents.length || files.reduce((size, file) => size + file.text.length, 0) > 60000);
    const scopedRequest = new Request(request.url, { method: "POST", body: JSON.stringify({ message: question, history: aiHistory, profile, quotes, documents, documentConsent: consent }) });
    const result = await chatResponse(scopedRequest, { apiKey: env.OPENAI_API_KEY, model: env.OPENAI_MODEL, staffId, clientLevel: !policy });
    const response = await result.json() as { reply?: string; mode?: string; code?: string };
    if (result.ok && response.reply) {
      answer = response.reply + (clipped ? "\n\nI reviewed only the recent readable excerpts that fit in this request. Check the original files for the complete terms." : "");
      mode = response.mode === "ai" ? "ai" : "guided";
    } else if (response.code === "credits_required") warning = "OpenAI credits are unavailable. This answer uses guided assistance.";
    else warning = "Conversational AI is temporarily unavailable. This answer uses guided assistance.";
  }
  if (!answer) answer = policy ? guidedReply(question, docs, profile, history, quotes) : clientGuidance(question, profile, history);
  // Revalidate if an AI request gave a revoked staff session time to change.
  if (aiEnabled) await auth.requireStaff(request);
  const turn = await store.saveTurn(clientId, conversation, requestId, question, answer, mode, !!files.length && (mode === "guided" || consent));
  return json({ turn, conversation: await store.conversation(clientId, conversationId), warning });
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
    if (resource === "session" && path.length === 2 && method === "GET") return json({ email: staff.email, aiConfigured: !!env.OPENAI_API_KEY && !auth.demo, demo: !!auth.demo });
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
      if (sub === "conversations") {
        if (path.length === 4 && method === "POST") {
          const { policyId } = await body(request);
          return json(await store.newConversation(clientId, policyId == null ? null : requireId(policyId)), 201);
        }
        if (path.length === 5 && method === "GET") {
          const conversation = await store.conversation(clientId, requireId(recordId));
          const before = Number(url.searchParams.get("before") || 2147483647);
          if (!Number.isSafeInteger(before) || before < 1) throw new WorkspaceError(400, "Invalid conversation page.");
          const turns = await store.turns(clientId, conversation.id, 40, before);
          return json({ conversation, turns, older: turns.length && turns[0].revision > 1 ? turns[0].revision : null });
        }
        if (path.length === 5 && method === "POST") return await sendMessage(request, env, store, auth, staff.id, clientId, requireId(recordId));
      }
    }
    throw new WorkspaceError(404, "Endpoint not found.");
  } catch (error) {
    if (error instanceof WorkspaceError) return json({ error: error.message, ...(resource === "session" && authOverride?.demo ? { demo: true } : {}) }, error.status);
    return json({ error: "The workspace could not complete this request. Try again shortly." }, 503);
  }
}
