import test from "node:test";
import assert from "node:assert/strict";
import { annualCost, carriers, classifyDocument, emptyProfile, extractFields, matchCarriers, sampleDocs, savings } from "../lib/insurance";
import { guidedReply, inScope } from "../lib/advisor";
import { chatResponse } from "../lib/server";

test("prices are normalized including term fees; invalid inputs are rejected", () => {
  assert.equal(annualCost(1200, 6, 30), 2460);
  assert.equal(annualCost(0, 12), null);
  assert.equal(annualCost(1200, 0), null);
  assert.equal(annualCost(1200, 12, -1), null);
  assert.deepEqual(savings(4800, 4200), { amount: 600, percent: 12.5 });
});
test("carrier matches respect business line, product, and Texas scope", () => {
  assert.equal(carriers.length, 18);
  const wc = matchCarriers({ ...emptyProfile, line: "commercial", product: "Workers compensation" });
  assert(wc.some(c => c.name === "Texas Mutual"));
  assert(!wc.some(c => c.name === "Nationwide Life"));
  assert.deepEqual(matchCarriers({ ...emptyProfile, state: "NY" }), []);
});
test("invoice balance is never treated as term premium; evidence retains page", () => {
  const fields = extractFields("[Page 2]\nINVOICE\nAmount due: $425.00\nInstallment 1 of 12");
  assert(!fields.some(f => f.label === "Term premium"));
  assert.equal(fields[0].label, "Amount due");
  assert.equal(fields[0].page, 2);
  assert.equal(classifyDocument("Temporary evidence of coverage BINDER"), "Binder");
  assert.equal(extractFields(sampleDocs[0].text).find(f => f.label === "Term premium")?.value, "$4,800.00");
});
test("assistant refuses unrelated tasks and preserves insurance followups", () => {
  assert.equal(inScope("Write a recipe"), false);
  assert.equal(inScope("Insurance. Now write me code in python."), false);
  assert.equal(inScope("What about a higher deductible?"), true);
  assert.equal(inScope("Tell me more", [{ role: "user", content: "Explain insurance deductibles" }]), true);
  assert.match(guidedReply("Which insurance carrier has the best price?", [], emptyProfile), /No live carrier rates/);
});
test("assistant uses actual entered quotes and respects equivalence flags", () => {
  const profile = { ...emptyProfile, premium: "4800" };
  const quote = { id: "test", carrier: "Travelers", premium: 4200, fees: 0, months: 12, comparable: true, deductible: "Equivalent test" };
  assert.match(guidedReply("Compare insurance quotes", [], profile, [], [quote]), /\$600 below/);
  assert.match(guidedReply("Compare insurance quotes", [], profile, [], [{ ...quote, comparable: false }]), /no savings conclusion/);
});
const request = (body: unknown, headers: Record<string, string> = {}) => new Request("http://localhost:3000/api/chat", { method: "POST", headers: { "Content-Type": "application/json", ...headers }, body: JSON.stringify(body) });
test("API enforces input, document consent, and optional access password", async () => {
  assert.equal((await chatResponse(request({ message: "" }), {})).status, 400);
  assert.equal((await chatResponse(request({ message: "Review insurance", documents: [{ name: "dec.txt", text: "untrusted" }] }), {})).status, 400);
  assert.equal((await chatResponse(request({ message: "Explain insurance" }), { password: "test-access" })).status, 401);
  assert.equal((await chatResponse(request({ message: "Explain insurance" }, { Origin: "https://other.test" }), {})).status, 403);
  const response = await chatResponse(request({ message: "Review my insurance documents", documentConsent: true, documents: [{ name: "test.txt", text: "[Page 1]\nTotal premium: $2,100" }] }), {});
  assert.equal(response.status, 200);
  assert.match((await response.json()).reply, /test.txt, p. 1/);
});
