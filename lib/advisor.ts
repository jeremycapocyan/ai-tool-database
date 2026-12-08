import { annualCost, DIRECTORY_SOURCE, extractFields, matchCarriers, type Doc, type Message, type Profile, type Quote } from "./insurance";
import { assessQuoteCoverage, coverageChecklist, policyReview, reviewProfile } from "./policy-review";

const money = (n: number) => n.toLocaleString("en-US", { style: "currency", currency: "USD", minimumFractionDigits: 0, maximumFractionDigits: 2 });
const insuranceTerms = /\binsur(?:ance|ed|er|ers|ing|able)\b|\bpolic(?:y|ies)\b|\bcoverage\b|\bpremiums?\b|\bdeductibles?\b|\bcarriers?\b|\bclaims?\b|\bbinders?\b|\bdeclarations?\b|\bliability\b|\bunderwrit\w*\b|\bcentex\b|\bquotes?\b|\bworkers.?\s*comp\w*\b|\bendorsements?\b|\bexclusions?\b|\bloss runs?\b|\bsurety\b|\bumbrella\b|\bcoinsurance\b|\breinsurance\b|\bflood\b|\bwindstorm\b|\bcertificate of insurance\b/i;
const unrelated = /\b(weather forecast|write (?:a |me )?(?:poem|code|essay|recipe)|politic\w*|president|bitcoin|stock picks?|football|basketball|recipe|programming|javascript|python|vacation itinerary|restaurants?|movie recommendations?|translate this)\b/i;
const followup = /^(yes|no|please|what about|how about|can you explain|tell me more|why|what does that mean|compare|review|analyze|summarize|lower|cheaper|help|and |what if|which|how much|do i need|is that|is this|are these|explain|recommend|suggest|should i|would you|what (?:would|do|should)|give me (?:your )?(?:review|recommendation|suggestion))/i;
export function inScope(message: string, history: Message[] = [], hasCaseContext = false) {
  if (unrelated.test(message)) return false;
  if (insuranceTerms.test(message)) return true;
  if (/^(hi|hello|hey|thanks|thank you)[!. ]*$/i.test(message.trim())) return true;
  return (hasCaseContext || history.some(m => m.role === "user" && insuranceTerms.test(m.content))) && followup.test(message.trim());
}

function fields(doc: Doc) { return doc.fields.length ? doc.fields : extractFields(doc.text); }
function periodMonths(doc: Doc): number | null {
  const period = fields(doc).find(f => f.label === "Policy period")?.value;
  const matches = period?.match(/\b(?:\d{4}-\d{2}-\d{2}|\d{1,2}\/\d{1,2}\/\d{4})\b/g);
  if (matches?.length === 2) {
    const dates = matches.map(value => {
      const bits = value.includes("/") ? value.split("/").map(Number) : value.split("-").map(Number);
      const [y, m, d] = value.includes("/") ? [bits[2], bits[0], bits[1]] : bits;
      const date = new Date(Date.UTC(y, m - 1, d));
      return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d ? date : null;
    });
    if (dates[0] && dates[1] && dates[0].getUTCDate() === dates[1].getUTCDate()) {
      const months = (dates[1].getUTCFullYear() - dates[0].getUTCFullYear()) * 12 + dates[1].getUTCMonth() - dates[0].getUTCMonth();
      if (months >= 1 && months <= 36) return months;
    }
  }
  if (!period && /^annual premium\s*:/im.test(doc.text)) return 12;
  return null;
}

function marketRecommendation(profile: Profile, docs: Doc[]): string {
  const context = reviewProfile(profile, docs);
  if (context.mixedProducts) return "Review each coverage line separately before selecting a market. Choose which policy to remarket first.";
  const options = matchCarriers(context.profile);
  if (!options.length) return "Confirm the coverage type and risk state with Centex before choosing markets. The mapped partner screening is for Texas risks.";
  const standard = options.filter(c => c.kind !== "Residual market");
  const targets = standard.slice(0, 3);
  const lines = targets.map(c => `• ${c.name}: ${c.note}`);
  return `I suggest requesting comparable ${context.profile.product.toLowerCase()} quotes from ${targets.map(c => c.name).join(", ")}. This is a starting set from the mapped product categories in directory order, not a suitability or price ranking.\n${lines.join("\n")}\n${options.some(c => c.kind === "Residual market") ? "Treat residual-market options as a separate eligibility review if standard-market options are unavailable; they may have different terms.\n" : ""}Ask Centex to confirm agency access, current appetite, risk eligibility, and final terms. Partner source: ${DIRECTORY_SOURCE}`;
}

export function quoteReview(docs: Doc[], profile: Profile, quotes: Quote[]): string {
  const policyDocs = docs.filter(d => d.kind === "Declaration page");
  const baselineDoc = policyDocs.length === 1 ? policyDocs[0] : undefined;
  const baselinePremium = baselineDoc && fields(baselineDoc).find(f => f.label === "Term premium");
  const baselineMonths = baselineDoc ? periodMonths(baselineDoc) : null;
  const documentBaseline = baselinePremium && baselineMonths ? annualCost(Number(baselinePremium.value.replace(/[$,\s]/g, "")), baselineMonths) : null;
  const enteredBaseline = annualCost(Number(profile.premium), Number(profile.months), Number(profile.fees));
  const baseline = enteredBaseline || documentBaseline;
  const baselineSource = enteredBaseline ? "your entered current premium, term, and fees" : documentBaseline && baselineDoc ? `${baselineDoc.name}, p. ${baselinePremium!.page}; document premium only, fees not verified` : "not yet established";
  const baselineConflict = !!(enteredBaseline && documentBaseline && Math.abs(enteredBaseline - documentBaseline) > .01 && Number(profile.fees) === 0);
  const rows = quotes.flatMap(quote => {
    const cost = annualCost(quote.premium, quote.months, quote.fees);
    if (cost === null) return [];
    const assessment = assessQuoteCoverage(quote, profile, docs);
    return [{ quote, cost, warnings: assessment.warnings, verified: assessment.confirmed }];
  });
  const eligible = rows.filter(r => r.verified).sort((a, b) => a.cost - b.cost);
  const lowest = eligible[0];
  let recommendation: string;
  const mixedInsureds = new Set(docs.flatMap(d => fields(d).filter(f => f.label === "Named insured").map(f => f.value.toLowerCase()))).size > 1;
  if (mixedInsureds || reviewProfile(profile, docs).mixedProducts) recommendation = "Separate the accounts and coverage lines before selecting a quote. These documents are not established as one interchangeable policy; I would not make a combined switching or savings recommendation yet.";
  else if (baselineConflict) recommendation = `Resolve the baseline first: your entered annualized cost is ${money(enteredBaseline!)} but the declaration premium annualizes to ${money(documentBaseline!)} before unverified fees. They may describe different terms. I would not make a savings conclusion or recommend switching until the correct current cost is confirmed.`;
  else if (lowest) {
    const tied = eligible.filter(r => Math.abs(r.cost - lowest.cost) < .01);
    const name = tied.map(r => r.quote.carrier).join(" and ");
    if (!enteredBaseline && documentBaseline) recommendation = `I would shortlist ${name} at ${money(lowest.cost)} annualized based on the quotes you marked equivalent. The current declaration's premium annualizes to ${money(documentBaseline)}, but its fees are unverified. Confirm the full current cost before concluding there are savings or deciding to switch.`;
    else if (!baseline) recommendation = `${name} ${tied.length > 1 ? "are tied for the lowest annualized cost" : "has the lowest annualized cost"} among quotes you marked equivalent, at ${money(lowest.cost)}. I would use ${tied.length > 1 ? "these as the leading price candidates" : "this as the leading price candidate"}, then verify the actual forms and underwriting. Add the current policy cost before concluding there are savings.`;
    else if (lowest.cost < baseline) recommendation = `I recommend ${name} as ${tied.length > 1 ? "the leading price candidates" : "the leading price candidate"} among the entered quotes you confirmed as equivalent: ${money(lowest.cost)} annualized, ${money(baseline - lowest.cost)} below the ${money(baseline)} baseline (${((baseline - lowest.cost) / baseline * 100).toFixed(1)}%). ${tied.length > 1 ? "These quotes are tied on price; choose based on verified terms and service rather than an arbitrary rank. " : ""}Make the switch only after the final forms, eligibility, effective date, and binding requirements are verified.`;
    else recommendation = `Keep the current policy as the price benchmark while reviewing whether it meets your needs. None of the entered, user-confirmed comparable quotes is cheaper than ${money(baseline)} annualized. ${lowest.quote.carrier}'s lowest comparable figure is ${money(lowest.cost)}. I would request a revised equivalent quote or consider a higher-priced option only for a documented coverage improvement.`;
  } else if (rows.length) recommendation = `Hold off on switching based on price alone. ${[...rows].sort((a, b) => a.cost - b.cost)[0].quote.carrier} has the lowest entered annualized figure, but there is no quote with confirmed equivalent coverage and no flagged tradeoff. Verify the differences first; there is no savings conclusion yet.`;
  else recommendation = "Request equivalent alternatives before choosing a replacement. I cannot identify a best-priced carrier without actual comparable quotes. Preserve required limits and confirm deductible affordability while shopping.";
  const comparisons = rows.map(({ quote, cost, warnings, verified }) => {
    const delta = baseline ? baseline - cost : null;
    return `• ${quote.carrier}: ${money(cost)} annualized (${money(quote.premium)} premium + ${money(quote.fees)} term fees over ${quote.months} months). ${verified ? `Equivalent coverage confirmed by you.${delta !== null && !baselineConflict ? ` ${delta > 0 ? money(delta) + " below" : delta < 0 ? money(-delta) + " above" : "Equal to"} the current baseline.` : ""}` : "Coverage equivalence needs verification; no savings conclusion."}${quote.deductible ? ` Notes: ${quote.deductible}` : ""}${warnings.length ? " Concerns: " + warnings.join(" ") : ""}`;
  });
  const uploaded = docs.filter(d => d.kind === "Quote").map(doc => {
    const get = (label: string) => fields(doc).find(f => f.label === label);
    const premium = get("Term premium"), months = periodMonths(doc);
    const value = premium ? Number(premium.value.replace(/[$,\s]/g, "")) : null;
    const cost = value && months ? annualCost(value, months) : null;
    const differences: string[] = [];
    for (const label of ["Dwelling limit", "Liability limit", "Deductible", "Wind / hail deductible", "Roof settlement", "Coverage trigger", "Retroactive date"]) {
      const proposed = get(label), current = baselineDoc && fields(baselineDoc).find(f => f.label === label);
      if (proposed && current && proposed.value.toLowerCase() !== current.value.toLowerCase()) differences.push(`${label}: proposed ${proposed.value} [${doc.name}, p. ${proposed.page}] versus current ${current.value} [${baselineDoc!.name}, p. ${current.page}]. Resolve this difference before marking the quote equivalent.`);
    }
    return `• ${doc.name}${doc.sample || /fictional/i.test(doc.text) ? " (fictional sample)" : ""}: ${premium ? `${premium.value} term premium [${doc.name}, p. ${premium.page}]` : "term premium not clearly extracted"}. ${cost ? `${money(cost)} annualized premium only; fees and coverage equivalence are unverified.` : "A complete term is not established; do not annualize the amount or assume it is an annual premium."}${differences.length ? "\n  " + differences.join("\n  ") : " Match limits, deductibles, valuation, exclusions, and endorsements to the current policy."}`;
  });
  const context = reviewProfile(profile, docs);
  return `My recommendation\n${recommendation}\n\nQuote review\n• Current annualized baseline: ${baseline ? money(baseline) : "not established"} (${baselineSource}).\n${comparisons.length ? comparisons.join("\n") : "• No actual carrier quote entries have been supplied."}${uploaded.length ? "\n\nUploaded quote findings\n" + uploaded.join("\n") + "\nUploaded quote extraction is preliminary. Enter the confirmed term, fees, and coverage verification in Quote comparison before treating it as a comparable replacement." : ""}\n\nCoverage and pricing actions\n${coverageChecklist(context.profile).map(item => "• " + item).join("\n")}\n• Request both paid-in-full and installment totals, including fees and any finance charges; compare the same dates and risk details.\n\nMarkets I suggest approaching\n${marketRecommendation(profile, docs)}\n\nNext steps\n• Obtain the complete proposed forms/endorsements and confirm any differences with the agent.\n• Confirm the required limits, maximum affordable deductible, and effective date before selecting an option.\n• Keep current coverage until replacement coverage is confirmed in writing.\n\nFigures are from your entries or cited documents. Annualization does not guarantee renewal pricing. No live carrier rates are connected; any switching recommendation is preliminary.`;
}

export function guidedReply(message: string, docs: Doc[], profile: Profile, history: Message[] = [], quotes: Quote[] = []) {
  if (!inScope(message, history, docs.length > 0 || quotes.length > 0)) return "I can help review insurance policies and quotes, recommend coverage questions to address, and suggest carrier options. Ask me about personal or commercial insurance, or upload a policy or quote for a review.";
  const q = message.toLowerCase();
  if (/^(hi|hello|hey|thanks|thank you)[!. ]*$/.test(q.trim())) return "Hello! I’m your Centex insurance assistant. I can review your policies and quotes, explain coverage tradeoffs, and recommend a practical next step. Upload the current declarations and any alternatives, or tell me the coverage you need and your renewal goal.";
  const reviewIntent = /review|analy|summari|assess|document|upload|recommend|suggest|should i|good polic|adequate|enough|is (?:this|that)|are these|what (?:would|do|should)|best option|which (?:one|option|is|would|quote|policy)/.test(q);
  const priceIntent = /cheaper|lower|saving|pric|compar|quotes?|carriers?|best fit|bundle|switch/.test(q);
  if (reviewIntent || priceIntent) {
    const combined = docs.length > 0 && reviewIntent && (!priceIntent || /\bpolic(?:y|ies)\b|\bdocuments?\b|\bboth\b/.test(q));
    if (combined) return policyReview(docs, profile) + (quotes.length || /quotes?|compar|pric/.test(q) ? "\n\n" + quoteReview(docs, profile, quotes) : "\n\nMarkets to consider\n" + marketRecommendation(profile, docs));
    if (priceIntent || quotes.length) return quoteReview(docs, profile, quotes);
    return policyReview(docs, profile);
  }
  if (/deductible/.test(q)) return "A deductible is what you contribute toward a covered loss under the policy. A larger deductible can reduce premium, but increases the amount you must fund after a loss.\n\nMy recommendation\nChoose a deductible you can comfortably pay, then request side-by-side quotes at the existing and proposed levels. Compare the actual premium reduction against the added out-of-pocket exposure. I would not raise it solely to reach a target price.\n\nHome policies can have separate wind/hail deductibles. If a policy states 2% of a $450,000 dwelling limit, that is $9,000, not 2% of the claim. This is an example; confirm your policy's stated basis and minimums. Share your actual deductible and proposed premium difference for a case-specific review.";
  if (/binder/.test(q)) return "A binder is temporary evidence of coverage subject to its own dates, limits, conditions, and authority.\n\nMy recommendation\nCheck the insured name, insurer, covered risks, effective/expiration dates, limits, deductibles, and outstanding conditions now. Obtain the final policy and reconcile it against the binder. Do not assume a quote, invoice, or request has bound coverage. Upload the binder and I can identify details that need confirmation.";
  if (/invoice|installment|billing/.test(q)) return "An invoice can show an installment, deposit, renewal balance, audit adjustment, or financed amount; it is not automatically the full policy premium.\n\nMy recommendation\nMatch the policy number and term to the declarations, reconcile the billing schedule, and compare full-term totals including fees and financing. Ask for paid-in-full and installment options rather than comparing the size of one payment. Upload both the invoice and declarations for a review.";
  if (/declaration/.test(q)) return "A declarations page summarizes the insured, carrier, term, premium, limits, and deductibles.\n\nMy recommendation\nUse it as the starting point for remarketing, then compare the full policy and endorsements so a lower premium does not hide a reduced limit, different settlement basis, or exclusion. Upload the current declarations and any renewal quote for a review with specific recommendations.";
  if (/general liability|professional liability|errors and omissions/.test(q)) return "General liability and professional liability address different exposures. General liability commonly concerns covered third-party bodily injury/property damage; professional liability concerns covered allegations arising from professional services, subject to the forms.\n\nMy recommendation\nIf the business gives advice, designs, or professional services, request a professional-liability needs assessment alongside general liability. Match the actual operations and contracts rather than assuming one replaces the other. Compare occurrence/aggregate limits, exclusions, defense costs, and any claims-made retroactive dates. Tell me the operations and contract requirements so I can suggest what to prioritize.\nReference: https://www.tdi.texas.gov/pubs/pc/pcgenliab.html";
  if (/workers.?\s*comp/.test(q)) return "For workers' compensation, I recommend verifying payroll by class code, states of operation, owner selections, loss runs, and any experience modification before shopping. Compare employers-liability terms and audit/payment arrangements as well as price.\n\nFor a Texas risk, Texas Mutual is a Centex partner to approach for a quote, subject to eligibility and underwriting. Share the operations and payroll information for a more focused review.\nPartner source: " + DIRECTORY_SOURCE;
  if (/flood/.test(q)) return "Flood and wind are different exposures, and homeowners coverage commonly needs a separate flood review.\n\nMy recommendation\nAsk for a separate flood quote when assessing property protection, and compare building/contents limits, deductibles, waiting periods, and valuation. Do not assume a windstorm policy fills a flood gap. Confirm the actual policy wording and location risk before selecting the protection.\nReference: https://www.tdi.texas.gov/Consumer/home-insurance-shopping-guide.html";
  if (/claim|covered|exclusion/.test(q)) return "The cause and date of loss, actual policy wording, and endorsements determine how a claim should be assessed.\n\nMy recommendation\nPreserve the relevant records, review the specific coverage/exclusion language, and contact the insurer or Centex for claims assistance and a written coverage position. I can explain the wording and identify follow-up questions, but cannot confirm or deny the claim. Upload the applicable wording and correspondence for a preliminary review.";
  const context = reviewProfile(profile, docs).profile;
  return `My recommendation\nReview the coverage need first, then compare the price of options that meet it. For ${context.product.toLowerCase()}, I would start here:\n${coverageChecklist(context).map(item => "• " + item).join("\n")}\n\nShare the current declarations, any proposed quotes, and what you want to improve. I can then explain what to keep, what to change, and which option is better supported by the available facts.`;
}
