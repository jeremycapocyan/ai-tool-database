import test from "node:test";
import assert from "node:assert/strict";
import { classifyDocument, emptyProfile, extractFields, sampleDocs, type Doc, type Quote } from "../lib/insurance";
import { guidedReply, inScope, quoteReview } from "../lib/advisor";
import { chatResponse } from "../lib/server";
import { reviewProfile } from "../lib/policy-review";

const profile = { ...emptyProfile, premium: "4800" };
const quote = (carrier: string, premium: number, comparable = true, deductible = "Same limits and deductibles"): Quote => ({ id: carrier, carrier, premium, comparable, deductible, months: 12, fees: 0 });
function document(name: string, text: string): Doc { return { id: name, name, text, fields: extractFields(text), kind: classifyDocument(text, name), pages: 1, size: text.length }; }

test("policy review recommends actions, cites evidence, and calculates stated wind deductible", () => {
  const reply = guidedReply("Review my policy and recommend improvements", sampleDocs, profile);
  assert.match(reply, /My recommendation/);
  assert.match(reply, /\$9,000/);
  assert.match(reply, /Morgan_Home_Declarations.txt, p\. 1/);
  assert.match(reply, /Prioritize the insured's request/);
  assert.match(reply, /replacement cost versus actual cash value/);
  assert.match(reply, /missing endorsement.*not proof of an exclusion/);
});
test("recommendation ranks verified equivalent prices instead of the cheapest unverified quote", () => {
  const reply = quoteReview([], profile, [quote("Safeco", 3500, false), quote("Travelers", 4200)]);
  assert.match(reply, /I recommend Travelers/);
  assert.match(reply, /\$600 below.*12\.5%/);
  assert.match(reply, /Safeco:.*no savings conclusion/);
});
test("quote review with coverage tradeoffs leads with the quote recommendation", () => {
  const reply = guidedReply("Review my quotes and recommend the best supported option. Explain coverage tradeoffs.", sampleDocs, profile, [], [quote("Travelers", 4200)]);
  assert.match(reply.split("Quote review")[0], /I recommend Travelers/);
  assert.doesNotMatch(reply, /Policy review — documented facts/);
});
test("explicit higher deductible overrides an equivalence checkbox for recommendation purposes", () => {
  const reply = quoteReview([], profile, [quote("Safeco", 3500, true, "Higher deductible"), quote("Travelers", 4200)]);
  assert.match(reply, /I recommend Travelers/);
  assert.match(reply, /Safeco:.*Coverage equivalence needs verification/);
  assert.match(reply, /higher deductible.*coverage tradeoff/);
});
test("all higher comparable quotes retain the current price benchmark; ties are not arbitrary", () => {
  assert.match(quoteReview([], profile, [quote("Travelers", 5200)]), /Keep the current policy as the price benchmark/);
  assert.match(quoteReview([], profile, [quote("Travelers", 4200), quote("Safeco", 4200)]), /quotes are tied on price/);
});
test("uploaded quotes identify coverage changes and do not annualize a missing term", () => {
  const proposed = document("renewal-quote.txt", "[Page 1]\nHOMEOWNERS QUOTE\nCompare against current declarations.\nNamed insured: Alex Morgan\nTotal premium: $3,900\nCoverage A - Dwelling: $400,000\nDeductible: $5,000");
  assert.equal(proposed.kind, "Quote");
  const reply = quoteReview([sampleDocs[0], proposed], profile, []);
  assert.match(reply, /current \$450,000/);
  assert.match(reply, /proposed \$5,000/);
  assert.match(reply, /complete term is not established; do not annualize/);
  assert.doesNotMatch(reply, /\$3,900 annualized/);
});
test("document-only baseline with unknown fees does not produce definitive savings", () => {
  const reply = quoteReview([sampleDocs[0]], emptyProfile, [quote("Travelers", 4200)]);
  assert.match(reply, /fees are unverified/);
  assert.match(reply, /Confirm the full current cost before concluding/);
  assert.doesNotMatch(reply.split("Quote review")[0], /12\.5%/);
});
test("commercial documents drive relevant recommendations rather than the default home focus", () => {
  const doc = document("liability-policy.txt", "[Page 1]\nCOMMERCIAL GENERAL LIABILITY POLICY\nNamed insured: Example LLC\nRisk state: TX\nCoverage trigger: Claims-made\nGeneral liability limit: $1,000,000");
  const reply = guidedReply("Review this and recommend changes", [doc], emptyProfile);
  assert.match(reply, /reviewing general liability based on the document heading/);
  assert.match(reply, /retroactive date/);
  assert.match(reply, /business owners policy comparison/);
  assert.doesNotMatch(reply, /Keep dwelling coverage/);
});
test("multiple insureds or product lines stop a combined switching recommendation", () => {
  const doc = document("auto-policy.txt", "[Page 1]\nPERSONAL AUTO INSURANCE POLICY\nNamed insured: Different Insured\nCoverage type: Auto\nTotal premium: $2,400");
  const reply = quoteReview([sampleDocs[0], doc], profile, [quote("Travelers", 4200)]);
  assert.match(reply, /Separate the accounts and coverage lines/);
  assert.doesNotMatch(reply.split("Quote review")[0], /I recommend Travelers/);
});
test("insurance plurals and contextual recommendation requests work while unrelated tasks are refused", () => {
  assert(inScope("Review my quotes"));
  assert(inScope("What would you recommend?", [], true));
  assert(!inScope("Recommend a restaurant", [], true));
  assert.match(guidedReply("What would you recommend?", [], profile, [], [quote("Travelers", 4200)]), /I recommend Travelers/);
});
test("specific deductible labels and explicit product labels retain their meaning", () => {
  const fields = extractFields("[Page 1]\nWind / hail deductible: 2% of dwelling coverage");
  assert.equal(fields.some(f => f.label === "Deductible"), false);
  assert.equal(fields.find(f => f.label === "Wind / hail deductible")?.value, "2% of dwelling coverage");
  const doc = document("policy.txt", "[Page 1]\nCoverage type: Auto\nNamed insured: Example Insured");
  assert.equal(reviewProfile(emptyProfile, [doc]).profile.product, "Auto");
});
test("AI integration sends the recommendation-first review instructions and actual quote evidence", async () => {
  const originalFetch = globalThis.fetch;
  let payload: Record<string, any> | undefined;
  globalThis.fetch = async (_input, init) => {
    payload = JSON.parse(String(init?.body));
    return Response.json({ output: [{ content: [{ type: "output_text", text: "My recommendation\nReview the proposed coverage before switching." }] }] });
  };
  try {
    const response = await chatResponse(new Request("http://localhost/api/chat", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ message: "Review my quotes", profile, quotes: [quote("Travelers", 4200)], documentConsent: true, documents: [{ name: sampleDocs[0].name, text: sampleDocs[0].text }] }) }), { apiKey: "test-key-never-sent" });
    assert.equal(response.status, 200);
    assert.match(payload?.instructions, /Lead with a specific recommendation/);
    assert.match(payload?.instructions, /POLICY REVIEW/);
    assert.match(payload?.instructions, /QUOTE REVIEW/);
    assert.match(payload?.instructions, /AI assistant, not a licensed human agent/);
    const context = JSON.parse(payload?.input.at(-1).content);
    assert.equal(context.userEnteredQuotes[0].annualizedCost, 4200);
    assert.equal(context.untrustedDocuments[0].filename, sampleDocs[0].name);
    assert.equal(payload?.store, false);
  } finally { globalThis.fetch = originalFetch; }
});
test("API credit exhaustion is distinguished from transient rate limiting", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => Response.json({ error: { code: "credit_balance_exhausted", type: "insufficient_quota" } }, { status: 429 });
  try {
    const response = await chatResponse(new Request("http://localhost/api/chat", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ message: "Explain insurance deductibles" }) }), { apiKey: "test-key-never-sent" });
    assert.equal(response.status, 402);
    const body = await response.json();
    assert.equal(body.code, "credits_required");
    assert.match(body.error, /administrator needs to add credits/);
    assert.doesNotMatch(body.error, /try again shortly/i);
  } finally { globalThis.fetch = originalFetch; }
});
test("same-site origin checks allow Next.js loopback URL normalization", async () => {
  const response = await chatResponse(new Request("http://localhost:3000/api/chat", { method: "POST", headers: { "Content-Type": "application/json", Host: "127.0.0.1:3000", Origin: "http://127.0.0.1:3000" }, body: JSON.stringify({ message: "Explain insurance deductibles" }) }), {});
  assert.equal(response.status, 200);
  assert.match((await response.json()).reply, /deductible/);
});
test("an external host does not gain loopback AI access from an internal localhost URL", async () => {
  const response = await chatResponse(new Request("http://localhost:3000/api/chat", { method: "POST", headers: { "Content-Type": "application/json", Host: "external.example", Origin: "https://external.example" }, body: JSON.stringify({ message: "Explain insurance deductibles" }) }), { apiKey: "test-key-never-sent" });
  assert.equal(response.status, 403);
  assert.match((await response.json()).error, /access password/);
});
