export type Line = "personal" | "commercial";
export type Product = "Homeowners" | "Auto" | "Renters" | "Umbrella" | "General liability" | "Business owners policy" | "Commercial auto" | "Workers compensation" | "Professional liability" | "Life" | "Windstorm";
export const products: Product[] = ["Homeowners", "Auto", "Renters", "Umbrella", "General liability", "Business owners policy", "Commercial auto", "Workers compensation", "Professional liability", "Life", "Windstorm"];
export type Carrier = { name: string; initials: string; color: string; lines: Line[]; products: Product[]; url: string; note: string; source: string; kind?: string };
export const DIRECTORY_SOURCE = "https://www.centexis.com/#carriers";
export const REVIEWED = "December 8, 2026";
export const carriers: Carrier[] = [
  { name: "Bristol West", initials: "BW", color: "blue", lines: ["personal"], products: ["Auto"], url: "https://www.bristolwest.com", source: "https://www.bristolwest.com", note: "Personal auto market to explore. Confirm driver eligibility and Texas availability." },
  { name: "BTIS", initials: "BT", color: "orange", lines: ["commercial"], products: ["General liability", "Business owners policy", "Workers compensation"], url: "https://my.btisinc.com", source: "https://www.btisinc.com", note: "Commercial insurance intermediary; the issuing insurer and program must be confirmed.", kind: "Intermediary" },
  { name: "Foremost", initials: "F", color: "blue", lines: ["personal"], products: ["Homeowners", "Auto"], url: "https://www.foremost.com", source: "https://www.foremost.com/products/", note: "Explore specialty personal property programs; eligibility depends on the particular program." },
  { name: "GEICO", initials: "G", color: "blue", lines: ["personal"], products: ["Auto"], url: "https://www.geico.com", source: "https://www.geico.com/auto-insurance/", note: "Personal auto candidate. Verify discounts and comparable liability limits." },
  { name: "Great American Insurance Company", initials: "GA", color: "red", lines: ["commercial"], products: [], url: "https://www.greatamericaninsurancegroup.com", source: "https://www.greatamericaninsurancegroup.com", note: "Specialty commercial programs. Ask an agent to confirm the appropriate program and appetite." },
  { name: "Hiscox", initials: "H", color: "red", lines: ["commercial"], products: ["General liability", "Professional liability", "Business owners policy"], url: "https://www.hiscox.com", source: "https://www.hiscox.com/small-business-insurance", note: "Small business liability and professional coverage to explore. Class and operations require review." },
  { name: "Homeowners of America", initials: "HA", color: "orange", lines: ["personal"], products: ["Homeowners"], url: "https://hoaic.com", source: "https://hoaic.com", note: "Homeowners market to explore. Roof, location, loss history, and underwriting require confirmation." },
  { name: "Liberty Mutual", initials: "LM", color: "navy", lines: ["personal"], products: ["Homeowners", "Auto", "Renters", "Umbrella"], url: "https://www.libertymutual.com", source: "https://www.libertymutual.com", note: "Explore personal insurance options and eligible bundles; confirm the agency's available programs." },
  { name: "Mercury", initials: "M", color: "red", lines: ["personal"], products: ["Auto", "Homeowners"], url: "https://www.mercuryinsurance.com", source: "https://www.mercuryinsurance.com", note: "Personal auto and home candidate, subject to location and underwriting." },
  { name: "National General", initials: "NG", color: "blue", lines: ["personal"], products: ["Auto", "Homeowners"], url: "https://nationalgeneral.com", source: "https://nationalgeneral.com", note: "Personal auto and home options to review. Confirm the specific issuing company and program." },
  { name: "Nationwide Life", initials: "N", color: "blue", lines: ["personal"], products: ["Life"], url: "https://www.nationwide.com", source: "https://www.nationwide.com/personal/insurance/life/", note: "Life insurance candidate. Needs, term, health, and underwriting affect eligibility and pricing." },
  { name: "Progressive", initials: "P", color: "blue", lines: ["personal", "commercial"], products: ["Auto", "Commercial auto"], url: "https://www.progressive.com", source: "https://www.progressivecommercial.com/commercial-auto-insurance/", note: "Personal and commercial auto candidate. Confirm vehicle use, drivers, radius, and limits." },
  { name: "Safeco", initials: "S", color: "blue", lines: ["personal"], products: ["Homeowners", "Auto", "Renters", "Umbrella"], url: "https://www.safeco.com", source: "https://www.safeco.com", note: "Personal lines candidate. Confirm current program access and servicing with Centex." },
  { name: "Texas Fair Plan", initials: "TF", color: "green", lines: ["personal"], products: ["Homeowners"], url: "https://www.texasfairplan.org", source: "https://www.texasfairplan.org", note: "Residual property market with specific eligibility requirements and coverage limitations. Agent review required.", kind: "Residual market" },
  { name: "Texas Mutual", initials: "TM", color: "blue", lines: ["commercial"], products: ["Workers compensation"], url: "https://www.texasmutual.com", source: "https://www.texasmutual.com/employers/", note: "Texas workers' compensation candidate. Payroll, class codes, experience, and losses need review." },
  { name: "Texas Windstorm", initials: "TW", color: "blue", lines: ["personal", "commercial"], products: ["Windstorm"], url: "https://www.twia.org", source: "https://www.twia.org", note: "Wind and hail coverage for eligible Texas coastal properties; not a complete homeowners replacement.", kind: "Residual market" },
  { name: "Travelers", initials: "T", color: "red", lines: ["personal", "commercial"], products: ["Homeowners", "Auto", "Renters", "Umbrella", "General liability", "Business owners policy", "Commercial auto", "Workers compensation"], url: "https://www.travelers.com", source: "https://www.travelers.com", note: "Personal and business insurance candidate. Confirm business class, location, and current appetite." },
  { name: "USLI", initials: "U", color: "navy", lines: ["commercial"], products: ["General liability", "Professional liability"], url: "https://www.usli.com", source: "https://www.usli.com", note: "Small commercial and specialty liability programs; confirm the product and eligible business class." },
];
export type Profile = { line: Line; product: Product; state: string; insured: string; premium: string; months: string; fees: string; notes: string };
export const emptyProfile: Profile = { line: "personal", product: "Homeowners", state: "TX", insured: "", premium: "", months: "12", fees: "0", notes: "" };
export type Doc = { id: string; name: string; text: string; pages: number; kind: string; size: number; sample?: boolean; fields: Field[] };
export type Field = { label: string; value: string; evidence: string; page: number };
export type Quote = { id: string; carrier: string; premium: number; months: number; fees: number; comparable: boolean; deductible: string };
export type Message = { role: "user" | "assistant"; content: string; mode?: string; documentContext?: boolean };

export function annualCost(premium: number, months: number, fees = 0) {
  if (![premium, months, fees].every(Number.isFinite) || premium <= 0 || fees < 0 || months < 1 || months > 36) return null;
  return (premium + fees) * 12 / months;
}
export function savings(current: number, quote: number) { return { amount: current - quote, percent: (current - quote) / current * 100 }; }
export function matchCarriers(profile: Profile) {
  if (profile.state.toUpperCase() !== "TX") return [];
  return carriers.filter(c => c.lines.includes(profile.line) && c.products.includes(profile.product));
}
export function classifyDocument(text: string, name = "") {
  const input = `${name}\n${text}`.toLowerCase();
  if (/\binvoice\b|amount due|billing statement/.test(input)) return "Invoice";
  if (/\bbinder\b|temporary evidence/.test(input)) return "Binder";
  if (/declaration|\bdec page/.test(input)) return "Declaration page";
  if (/insured request|change request|please (add|remove|change)|endorsement request/.test(input)) return "Insured request";
  return "Insurance document";
}
export function extractFields(text: string): Field[] {
  const rules: [string, RegExp][] = [
    ["Named insured", /(?:named insured|insured name)\s*[:\-]\s*([^\n]{2,100})/i],
    ["Carrier", /(?:insurance company|carrier|insurer)\s*[:\-]\s*([^\n]{2,100})/i],
    ["Policy number", /policy\s*(?:number|no\.?|#)\s*[:\-]?\s*([A-Z0-9][A-Z0-9\- ]{2,45})/i],
    ["Policy period", /(?:policy period|effective dates)\s*[:\-]\s*([^\n]{4,100})/i],
    ["Term premium", /(?:total policy premium|annual premium|total premium|term premium)\s*[:\-]\s*(\$?\s*[\d,]+(?:\.\d{2})?)/i],
    ["Amount due", /(?:amount due|total due)\s*[:\-]\s*(\$?\s*[\d,]+(?:\.\d{2})?)/i],
    ["Dwelling limit", /(?:coverage a(?:\s*[-–]\s*dwelling)?|dwelling limit)\s*[:\-]\s*(\$?\s*[\d,]+(?:\.\d{2})?)/i],
    ["Liability limit", /(?:general liability limit|personal liability|liability limit)\s*[:\-]\s*([^\n]{2,80})/i],
    ["Deductible", /(?:all other perils deductible|deductible)\s*[:\-]\s*([^\n]{1,100})/i],
    ["Wind / hail deductible", /(?:wind\s*(?:and|\/)\s*hail deductible|windstorm deductible)\s*[:\-]\s*([^\n]{1,100})/i],
    ["Requested change", /(?:requested change|insured request|change requested)\s*[:\-]\s*([^\n]{3,300})/i],
  ];
  return rules.flatMap(([label, expression]) => {
    const match = expression.exec(text);
    if (!match) return [];
    const preceding = text.slice(0, match.index);
    const markers = [...preceding.matchAll(/\[Page (\d+)\]/g)];
    return [{ label, value: match[1].trim(), evidence: match[0].trim(), page: markers.length ? Number(markers.at(-1)![1]) : 1 }];
  });
}

export const sampleDocs: Doc[] = [
  { id: "sample-dec", name: "Morgan_Home_Declarations.txt", pages: 1, size: 830, kind: "Declaration page", sample: true, fields: [], text: "[Page 1]\nSAMPLE — FICTIONAL TRAINING DATA\nHOMEOWNERS DECLARATIONS\nNamed insured: Alex Morgan\nCarrier: Example Current Insurer\nPolicy number: SAMPLE-HO-1024\nPolicy period: 01/01/2027 to 01/01/2028\nTotal policy premium: $4,800.00\nCoverage A - Dwelling: $450,000\nPersonal liability: $300,000\nAll other perils deductible: $2,500\nWind / hail deductible: 2% of dwelling coverage\nRisk location: Round Rock, TX\nRoof age: 8 years\nCoverage forms and endorsements must be reviewed separately.\nThis fictional declaration is not evidence of insurance." },
  { id: "sample-invoice", name: "Morgan_Renewal_Invoice.txt", pages: 1, size: 440, kind: "Invoice", sample: true, fields: [], text: "[Page 1]\nSAMPLE — FICTIONAL TRAINING DATA\nRENEWAL INVOICE\nNamed insured: Alex Morgan\nPolicy number: SAMPLE-HO-1024\nInvoice date: 12/01/2026\nAmount due: $4,800.00\nPayment due date: 01/01/2027\nBilling: annual, paid in full\nNo installment fees shown.\nVerify that the invoice matches the quoted policy period.\nThis sample invoice is not a quote or evidence of coverage." },
  { id: "sample-request", name: "Morgan_Insured_Request.txt", pages: 1, size: 350, kind: "Insured request", sample: true, fields: [], text: "[Page 1]\nSAMPLE — FICTIONAL TRAINING DATA\nINSURED REQUEST\nNamed insured: Alex Morgan\nRequested change: Please review my renewal for a lower premium while keeping my dwelling limit and deductibles the same. Check bundling my auto policy.\nRisk state: TX\nNo signed application, loss runs, or replacement cost estimate supplied.\nThis request does not change or bind coverage." },
].map(d => ({ ...d, fields: extractFields(d.text) }));

const insuranceTerms = /\binsur(?:ance|ed|er|ers|ing|able)\b|\bpolic(?:y|ies)\b|\bcoverage\b|\bpremium\b|\bdeductible\b|\bcarrier\b|\bclaims?\b|\bbinder\b|\bdeclarations?\b|\bliability\b|\bunderwrit\w*\b|\bcentex\b|\bquote\b|\bworkers.?\s*comp\w*\b|\bendorsements?\b|\bexclusions?\b|\bloss runs?\b|\bsurety\b|\bumbrella\b|\bcoinsurance\b|\breinsurance\b|\bflood\b|\bwindstorm\b|\bcertificate of insurance\b/i;
const unrelated = /\b(weather forecast|write (?:a |me )?(?:poem|code|essay|recipe)|politic\w*|president|bitcoin|stock picks?|football|basketball|recipe|programming|javascript|python|vacation|translate this)\b/i;
export function inScope(message: string, history: Message[] = []) {
  if (unrelated.test(message)) return false;
  if (insuranceTerms.test(message)) return true;
  if (/^(hi|hello|hey|thanks|thank you)[!. ]*$/i.test(message.trim())) return true;
  return history.some(m => m.role === "user" && insuranceTerms.test(m.content)) && /^(yes|no|please|what about|how about|can you explain|tell me more|why|what does that mean|compare|review|analyze|summarize|lower|cheaper|help|and |what if|which|how much|do i need|is that|explain)/i.test(message.trim());
}

export function guidedReply(message: string, docs: Doc[], profile: Profile, history: Message[] = [], quotes: Quote[] = []) {
  if (!inScope(message, history)) return "I can help with insurance questions, policy documents, coverage, and carrier comparisons. Ask me about your personal or commercial insurance, or upload a document to review.";
  const q = message.toLowerCase();
  if (/^(hi|hello|hey|thanks|thank you)[!. ]*$/.test(q.trim())) return "Hello! I’m your Centex insurance assistant. I can explain coverage, review declarations, binders, invoices, or insured requests, and help prepare a carrier shortlist. What would you like to review?";
  if (/deductible/.test(q) && !/review|analy|compar|lower|cheaper/.test(q)) return "A deductible is the amount you are responsible for on a covered claim before the insurer pays, subject to the policy. A higher deductible can lower the premium but increases your out-of-pocket exposure.\n\nHome policies may have separate wind/hail or named-storm deductibles. A percentage deductible is typically based on a specified insured value, not the claim amount. For example, 2% of a $450,000 dwelling limit is $9,000. This is an illustration; check your policy's calculation and applicable endorsements.";
  if (/binder/.test(q) && !/review|analy/.test(q)) return "An insurance binder is temporary evidence of coverage, subject to its terms, stated dates, limits, conditions, and the insurer's authority. It is not the complete policy. Check the named insured, insurer, effective and expiration dates, covered locations or vehicles, limits, deductibles, and outstanding conditions.\n\nDo not assume a quote, invoice, or insured request binds coverage. A licensed agent or insurer must confirm whether coverage is in force.";
  if (/invoice|installment|billing/.test(q) && !/review|analy|compar/.test(q)) return "An insurance invoice shows a payment obligation. The amount due might be a down payment, installment, renewal amount, audit adjustment, or financed balance; it is not automatically the total policy premium. Match the policy number and period to the declarations, then review fees, taxes, due dates, and financing charges. Confirm payment and coverage status with the agent or insurer.";
  if (/declaration/.test(q) && !/review|analy|compar/.test(q)) return "A declarations page summarizes the insured, insurer, policy period, covered risks, premium, limits, and deductibles. It does not contain every exclusion or condition. Review the policy forms and endorsements before judging equivalent coverage or confirming a claim. Upload the declarations to extract labeled fields with source references.";
  if (/general liability|professional liability|errors and omissions/.test(q) && !/review|analy|compar|carrier/.test(q)) return "General liability commonly addresses covered third-party bodily injury, property damage, and personal or advertising injury claims. Professional liability (often called errors and omissions) addresses covered claims arising from professional services. The policies have different triggers and exclusions.\n\nTo review business coverage, gather the business description, state, annual revenue, payroll, subcontractor use, required contract limits, and loss history. For claims-made policies, compare retroactive dates and reporting terms.";
  if (/workers.?\s*comp/.test(q) && !/review|analy|compar|carrier/.test(q)) return "Workers' compensation generally provides benefits for covered work-related injuries or illness, subject to the policy and state rules. For a quote, gather payroll by class code, operations, locations, experience modification information if applicable, and loss runs. Texas Mutual is listed as a Centex partner and is a candidate to explore for Texas workers' compensation; underwriting and pricing must be confirmed.";
  if (/flood/.test(q) && !/review|analy|compar/.test(q)) return "Flood and wind damage are different risks. Standard homeowners policies generally exclude flood; separate flood coverage may be needed. Review the cause-of-loss wording, building and contents limits, deductibles, waiting periods, and exclusions with your agent. A windstorm policy is not a substitute for flood insurance.";
  if (/claim|covered|exclusion/.test(q) && !/review|analy|compar/.test(q)) return "Whether a loss is covered depends on the actual policy language, endorsements, exclusions, dates, and facts. I can help identify questions and explain wording, but cannot confirm or deny a claim. Gather the declarations, full policy and endorsements, date and cause of loss, and any insurer correspondence. Contact the carrier or Centex for a coverage determination and claims assistance.";
  if (/review|analy|summari|document|upload/.test(q)) {
    if (!docs.length) return "Upload a declaration page, binder, invoice, or insured request to begin. I’ll extract clearly labeled fields and cite their document and page. Confirm the extracted values before using them for a comparison.\n\nFor pricing, add the full term premium, policy period, fees, limits, deductibles, endorsements, and loss history. An invoice installment alone is not enough to establish the annual premium.";
    return `Document review · ${docs.length} document${docs.length === 1 ? "" : "s"}\n\n${docs.map(d => `${d.name}${d.sample ? " (fictional sample)" : ""}\n${d.fields.length ? d.fields.map(f => `• ${f.label}: ${f.value} [${d.name}, p. ${f.page}]`).join("\n") : "• No confidently labeled fields found. Review the original text or enable AI for a deeper analysis."}`).join("\n\n")}\n\nCheck before remarketing\n• Confirm policy term, total premium, fees, and whether an invoice is an installment.\n• Match limits, deductibles, valuation, exclusions, and endorsements.\n• Obtain loss history and missing underwriting details.\n\nExtracted values are unverified. An insured request does not change coverage, and a binder has its own dates and conditions.`;
  }
  if (/cheaper|lower|saving|pric|compar|quote|carrier|best fit|bundle/.test(q)) {
    const matches = matchCarriers(profile);
    const cost = annualCost(Number(profile.premium), Number(profile.months), Number(profile.fees));
    const quoteReview = quotes.length ? `\n\nUser-entered quote comparison\n${quotes.map(quote => {
      const price = annualCost(quote.premium, quote.months, quote.fees);
      if (!price) return `${quote.carrier}: invalid price details; review the quote entry.`;
      const delta = cost ? cost - price : null;
      return `• ${quote.carrier}: $${price.toLocaleString("en-US", { maximumFractionDigits: 2 })} annualized. ${quote.comparable && delta !== null ? `${delta > 0 ? "$" + delta.toLocaleString("en-US", { maximumFractionDigits: 2 }) + " below" : delta < 0 ? "$" + Math.abs(delta).toLocaleString("en-US", { maximumFractionDigits: 2 }) + " above" : "Equal to"} the baseline; equivalent coverage confirmed by you.` : "Coverage equivalence or baseline needs confirmation; no savings conclusion."}${quote.deductible ? " Notes: " + quote.deductible : ""}`;
    }).join("\n")}\nFigures are entered by you, not retrieved from a carrier. Annualizing different terms does not guarantee equal renewal pricing.` : "";
    return `Start with equivalent coverage\n${cost ? `Your entered baseline annualizes to $${cost.toLocaleString("en-US", { maximumFractionDigits: 2 })}, including entered fees.` : "Enter the current term premium, term length, and fees in Quote comparison to establish a baseline."}${quoteReview}\n\n${matches.length ? `Preliminary ${profile.product.toLowerCase()} markets for Texas: ${matches.map(c => c.name).join(", ")}.` : "Confirm the state, line of business, and coverage need with Centex before choosing a market."}\nThese are product-category candidates from the Centex partner directory, not underwriting approvals or price rankings. An agent must confirm appointment, availability, and appetite.\n\nLook for eligible bundles, verified discounts, accurate risk details, and suitable payment plans. Compare the same limits, valuation, deductibles, exclusions, and endorsements. A lower premium with reduced coverage is a tradeoff.\n\n${quotes.length ? "Have your agent verify the entered quotes and coverage." : "Add actual carrier quotes to calculate potential savings."} No live carrier rates are connected, so I cannot promise a cheaper price.\n\nPartner source: ${DIRECTORY_SOURCE}`;
  }
  return "I can help you work through this insurance question. In guided mode, I can explain deductibles, declarations, binders, billing, liability, claims basics, and quote comparisons. For a specific review, share the coverage type, state, policy period, and the wording you want explained.\n\nPersonal lines: consider the home, vehicles, property, and liability exposure. Commercial lines: consider business operations, locations, revenue, payroll, vehicles, and contractual requirements. The full policy and endorsements control coverage. For broader conversational answers, the administrator can connect the AI service.";
}
