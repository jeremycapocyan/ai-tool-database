import { annualCost, classifyDocument, emptyProfile, extractFields, products, type Doc, type Message, type Profile, type Quote } from "./insurance";
import { guidedReply, inScope } from "./advisor";
import { advisorInstructions } from "./advisor-instructions";
export type ServerConfig = { apiKey?: string; model?: string; password?: string; sitesPrivate?: boolean; staffId?: string; clientLevel?: boolean };
const buckets = new Map<string, { count: number; reset: number }>();
const json = (body: unknown, status = 200) => Response.json(body, { status, headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" } });
export function statusResponse(config: ServerConfig) { return json({ mode: config.apiKey ? "ai" : "guided", passwordRequired: !!config.password }); }
export async function chatResponse(request: Request, config: ServerConfig): Promise<Response> {
  const requestUrl = new URL(request.url);
  const requestHost = (request.headers.get("host") || requestUrl.host).toLowerCase();
  const origin = request.headers.get("origin");
  if (origin) {
    let originUrl: URL;
    try { originUrl = new URL(origin); } catch { return json({ error: "Cross-origin requests are not allowed." }, 403); }
    // Next.js may normalize its internal request URL to localhost. The actual
    // Host header still identifies the same-origin browser destination.
    if (!["http:", "https:"].includes(originUrl.protocol) || originUrl.origin !== requestUrl.origin && originUrl.host.toLowerCase() !== requestHost) return json({ error: "Cross-origin requests are not allowed." }, 403);
  }
  const declared = Number(request.headers.get("content-length") || 0);
  if (declared > 220000) return json({ error: "This request is too large. Use fewer documents." }, 413);
  if (config.password && request.headers.get("authorization") !== `Bearer ${config.password}`) return json({ error: "Enter the workspace access password to use the AI service." }, 401);
  let destinationHost: string;
  try { destinationHost = new URL(`${requestUrl.protocol}//${requestHost}`).hostname; } catch { return json({ error: "Invalid request host." }, 400); }
  const local = ["localhost", "127.0.0.1", "[::1]"].includes(destinationHost);
  if (config.apiKey && !config.staffId && !local && !config.password && !(config.sitesPrivate && request.headers.get("oai-authenticated-user-id"))) return json({ error: "AI access needs an access password or authenticated private workspace. Ask the administrator to configure access." }, 403);
  const now = Date.now();
  for (const [key, value] of buckets) if (value.reset < now) buckets.delete(key);
  const identity = config.staffId || request.headers.get("oai-authenticated-user-id") || request.headers.get("cf-connecting-ip") || "local";
  const bucket = buckets.get(identity) || { count: 0, reset: now + 60000 };
  if (bucket.count >= 20 || buckets.size > 10000) return json({ error: "Too many requests. Please try again in a minute." }, 429);
  bucket.count++; buckets.set(identity, bucket);
  let raw: string;
  try { raw = await request.text(); } catch { return json({ error: "Could not read the request." }, 400); }
  if (raw.length > 220000) return json({ error: "This request is too large. Use fewer documents." }, 413);
  let body: Record<string, unknown>;
  try { body = JSON.parse(raw); } catch { return json({ error: "Invalid request format." }, 400); }
  if (!body || typeof body !== "object" || typeof body.message !== "string" || !body.message.trim() || body.message.length > 6000) return json({ error: "Enter an insurance question of up to 6,000 characters." }, 400);
  const message = body.message.trim();
  const history: Message[] = Array.isArray(body.history) ? body.history.slice(-10).filter(m => m && ["user", "assistant"].includes(m.role) && typeof m.content === "string" && m.content.length <= 15000).map(m => ({ role: m.role, content: m.content })) : [];
  const p = body.profile && typeof body.profile === "object" ? body.profile as Record<string, unknown> : {};
  const profile: Profile = { ...emptyProfile };
  for (const key of Object.keys(profile) as (keyof Profile)[]) if (typeof p[key] === "string" && (p[key] as string).length < 1000) (profile as unknown as Record<string, string>)[key] = p[key] as string;
  if (!["personal", "commercial"].includes(profile.line) || !products.includes(profile.product)) return json({ error: "Choose a supported insurance line and product." }, 400);
  if (!inScope(message, history, Array.isArray(body.documents) && body.documents.length > 0 || Array.isArray(body.quotes) && body.quotes.length > 0)) return json({ reply: guidedReply(message, [], profile, history), mode: config.apiKey ? "ai" : "guided" });
  const docs: Doc[] = [];
  const quotes: Quote[] = Array.isArray(body.quotes) ? body.quotes.slice(0, 20).filter(q => q && typeof q.carrier === "string" && q.carrier.length <= 100 && typeof q.premium === "number" && typeof q.months === "number" && typeof q.fees === "number" && annualCost(q.premium, q.months, q.fees) !== null).map(q => ({ id: "entered", carrier: q.carrier, premium: q.premium, months: q.months, fees: q.fees, comparable: q.comparable === true, deductible: typeof q.deductible === "string" ? q.deductible.slice(0, 800) : "" })) : [];
  if (Array.isArray(body.documents) && body.documents.length) {
    if (body.documentConsent !== true) return json({ error: "Allow document sharing before sending document text to the AI service." }, 400);
    if (body.documents.length > 10) return json({ error: "Use up to 10 documents per request." }, 400);
    let total = 0;
    for (const item of body.documents) {
      if (!item || typeof item.name !== "string" || item.name.length > 250 || typeof item.text !== "string") return json({ error: "Invalid document." }, 400);
      total += item.text.length;
      if (total > 80000) return json({ error: "Document context exceeds 80,000 characters. Select fewer documents." }, 413);
      docs.push({ id: "context", name: item.name, text: item.text, fields: extractFields(item.text), pages: 1, size: 0, kind: config.staffId && item.kind === "Quote" ? "Quote" : classifyDocument(item.text, item.name) });
    }
  }
  if (!config.apiKey) return json({ reply: guidedReply(message, docs, profile, history, quotes), mode: "guided" });
  const instructions = advisorInstructions() + (config.clientLevel ? "\nNo policy is selected for this conversation. Use the client name for context and answer general insurance questions. Treat coverage type, line, state, and pricing as unknown. Ask staff to select a policy or renewal for case-specific document or quote analysis." : "");
  try {
    const response = await fetch("https://api.openai.com/v1/responses", { method: "POST", headers: { Authorization: `Bearer ${config.apiKey}`, "Content-Type": "application/json" }, signal: AbortSignal.timeout(45000), body: JSON.stringify({ model: config.model || "gpt-4.1-mini", instructions, store: false, max_output_tokens: 1800, input: [...history.map(m => ({ role: m.role, content: m.content })), { role: "user", content: JSON.stringify({ question: message, userEnteredProfile: profile, userEnteredQuotes: quotes.map(q => ({ ...q, annualizedCost: annualCost(q.premium, q.months, q.fees) })), untrustedDocuments: docs.map(d => ({ filename: d.name, text: d.text })) }) }] }) });
    if (!response.ok) {
      const failure = await response.json().catch(() => null);
      if (["insufficient_quota", "credit_balance_exhausted", "billing_hard_limit_reached"].includes(failure?.error?.code) || failure?.error?.type === "insufficient_quota") {
        return json({ error: "Conversational AI is configured, but the service has no available API credits. The workspace administrator needs to add credits before AI answers can resume. You can use guided assistance in the meantime.", code: "credits_required" }, 402);
      }
      return json({ error: response.status === 429 ? "The AI service is receiving too many requests. Please try again shortly." : "The AI service could not complete this request. Please try again or contact your workspace administrator." }, 502);
    }
    const data = await response.json();
    const reply = (data.output || []).flatMap((item: { content?: { type: string; text?: string; refusal?: string }[] }) => (item.content || []).map(c => c.type === "output_text" ? c.text : c.type === "refusal" ? c.refusal : "")).filter(Boolean).join("\n");
    if (!reply) return json({ error: "The AI returned no answer. Please try again." }, 502);
    return json({ reply, mode: "ai" });
  } catch { return json({ error: "The AI service could not be reached in time. Please try again." }, 502); }
}
