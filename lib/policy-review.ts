import { products, type Doc, type Field, type Product, type Profile, type Quote } from "./insurance";

const dollars = (amount: number) => amount.toLocaleString("en-US", { style: "currency", currency: "USD", minimumFractionDigits: 0, maximumFractionDigits: 2 });
const amount = (value: string) => Number(value.replace(/[$,\s]/g, ""));
export const reviewSources = {
  home: "https://www.tdi.texas.gov/Consumer/home-insurance-shopping-guide.html",
  commercial: "https://www.tdi.texas.gov/pubs/pc/pcgenliab.html",
};
const commercialProducts: Product[] = ["General liability", "Business owners policy", "Commercial auto", "Workers compensation", "Professional liability"];

export function documentProduct(doc: Doc): Product | undefined {
  const label = /^(?:coverage type|policy type|line of business)\s*:\s*([^\n]+)/im.exec(doc.text)?.[1] || "";
  const exactProduct = products.find(product => product.toLowerCase() === label.trim().toLowerCase());
  if (exactProduct) return exactProduct;
  const title = doc.text.split("\n").filter(line => /\b(?:policy|insurance|declarations?|binder|quote)\b/i.test(line) && !/\b(?:not|no|exclude|request|please|compare|explore)\b/i.test(line)).slice(0, 6).join(" ");
  const text = label + " " + title;
  if (/commercial auto/i.test(text)) return "Commercial auto";
  if (/professional liability|errors (?:and|&) omissions/i.test(text)) return "Professional liability";
  if (/workers.? compensation|workers.? comp\b/i.test(text)) return "Workers compensation";
  if (/business ?owners|\bBOP\b/i.test(text)) return "Business owners policy";
  if (/general liability|\bCGL\b/i.test(text)) return "General liability";
  if (/homeowners|home insurance/i.test(text)) return "Homeowners";
  if (/renters/i.test(text)) return "Renters";
  if (/personal auto|auto insurance/i.test(text)) return "Auto";
  if (/umbrella/i.test(text)) return "Umbrella";
  if (/life insurance/i.test(text)) return "Life";
  if (/windstorm/i.test(text)) return "Windstorm";
}

export function reviewProfile(profile: Profile, docs: Doc[]): { profile: Profile; mixedProducts: boolean; inferred: boolean } {
  const detected = [...new Set(docs.map(documentProduct).filter((value): value is Product => !!value))];
  const states = [...new Set(docs.flatMap(doc => doc.fields.filter(f => f.label === "Risk state").map(f => f.value.toUpperCase())))];
  const product = detected.length === 1 ? detected[0] : profile.product;
  return {
    profile: { ...profile, product, line: detected.length === 1 ? commercialProducts.includes(product) ? "commercial" : product === "Windstorm" ? profile.line : "personal" : profile.line, state: states.length === 1 ? states[0] : states.length > 1 ? "" : profile.state },
    mixedProducts: detected.length > 1,
    inferred: detected.length === 1 && detected[0] !== profile.product,
  };
}

export function coverageChecklist(profile: Profile): string[] {
  switch (profile.product) {
    case "Homeowners": return ["Keep dwelling coverage tied to a current rebuild estimate; do not reduce it solely to reach a target premium.", "Compare roof and personal-property replacement cost versus actual cash value, wind/hail deductibles, water backup, ordinance or law, and loss-of-use limits.", "Request home/auto bundle and available protective-device discounts, then compare the combined total against separate policies."];
    case "Auto": return ["Match bodily-injury and property-damage liability, uninsured/underinsured motorist, medical/PIP selections, comprehensive and collision deductibles.", "Confirm every driver, vehicle, garaging address, mileage, and business or rideshare use before requesting discounts."];
    case "Renters": return ["Check replacement-cost personal property, liability, loss of use, and any valuables requiring scheduled coverage.", "Compare an auto/renters bundle against separate policies without reducing the property limit below your inventory value."];
    case "General liability": return ["Compare each-occurrence and aggregate limits, products/completed operations, defense costs, exclusions, and the actual business operations covered.", "Check contract requirements for additional insureds, primary/noncontributory wording, and waiver of subrogation; a certificate alone does not establish those endorsements.", "If you also need business property and income protection, request a business owners policy comparison where eligible."];
    case "Business owners policy": return ["Review liability, building/contents valuation, business income and waiting periods, deductibles, and exclusions together.", "Confirm locations, operations, revenue, payroll, and contract requirements. Ask whether cyber, professional liability, or commercial auto needs a separate quote."];
    case "Commercial auto": return ["Match covered-auto symbols, vehicle schedules, liability and physical-damage deductibles, hired/non-owned auto, and required filings.", "Verify drivers, vehicle use, operating radius, garaging, and loss runs before comparing rates."];
    case "Workers compensation": return ["Verify payroll by class code, included/excluded owners, states of operation, experience modification, and loss runs.", "Compare employers liability, audit basis, payment plans, and any requested endorsements. Correct classifications rather than understating payroll."];
    case "Professional liability": return ["Compare covered services, claims-made trigger, retroactive date, reporting requirements, defense costs, and exclusions.", "Preserve continuity of prior-acts protection; obtain written confirmation of replacement terms or tail options before ending the existing policy."];
    case "Umbrella": return ["Confirm underlying-policy requirements, covered household or business exposures, exclusions, and the umbrella limit.", "Coordinate the underlying policies and umbrella effective dates so the proposed structure does not leave a coverage gap."];
    case "Life": return ["Match death benefit, term length, guarantees, riders, and premium schedule to the insured's goals.", "Keep existing coverage until a replacement has been issued, accepted, and confirmed in force; review replacement consequences with a licensed professional."];
    case "Windstorm": return ["Confirm eligible location, wind/hail limits, deductible basis, property valuation, and inspection requirements.", "Review windstorm alongside the underlying property and any separate flood policy; it is not a complete homeowners replacement."];
  }
}

export function coverageWarnings(notes: string, baselineNotes = ""): string[] {
  const normalized = notes.replace(/\b(?:no|not|without)\s+(?:higher|increased|raised|larger)\s+deductibles?\b/gi, "");
  const warnings: string[] = [];
  if (/\b(?:higher|increased|raised|larger)\s+(?:(?:wind|hail|wind\/hail)\s+)?deductibles?\b/i.test(normalized)) warnings.push("The quote notes indicate a higher deductible; treat the lower premium as a coverage tradeoff until reviewed.");
  if (/\b(?:lower|reduced|decreased)\s+(?:(?:dwelling|liability|coverage|property)\s+)?limits?\b/i.test(normalized)) warnings.push("The quote notes indicate reduced limits; do not treat it as an equivalent replacement without resolving the difference.");
  if (/\b(?:new|additional|added)\s+exclusions?\b/i.test(normalized)) warnings.push("The quote notes identify added exclusions that need review before switching.");
  if (/\b(?:ACV|actual cash value)\b/i.test(notes) && /\b(?:RCV|replacement cost)\b/i.test(baselineNotes) && !/\b(?:not|no)\s+(?:ACV|actual cash value)\b/i.test(notes)) warnings.push("Actual cash value in the quote differs from the replacement-cost baseline; check the settlement provision before treating prices as comparable.");
  return warnings;
}

export function assessQuoteCoverage(quote: Quote, profile: Profile, docs: Doc[]) {
  const baselineNotes = profile.notes + "\n" + docs.filter(d => d.kind === "Declaration page").map(d => d.text).join("\n");
  const warnings = coverageWarnings(quote.deductible, baselineNotes);
  const insureds = new Set(docs.flatMap(d => d.fields.filter(f => f.label === "Named insured").map(f => f.value.toLowerCase())));
  if (insureds.size > 1 || reviewProfile(profile, docs).mixedProducts) warnings.push("Separate the insureds and coverage lines before treating this quote as an equivalent replacement.");
  return { warnings, confirmed: quote.comparable && warnings.length === 0 };
}

export function policyReview(docs: Doc[], selectedProfile: Profile): string {
  const context = reviewProfile(selectedProfile, docs);
  const profile = context.profile;
  if (!docs.length) return `My recommendation\nStart with a review of the current declarations and any renewal quote before changing coverage. Keep your current limits as the comparison baseline until their adequacy has been checked.\n\nWhat I will review\n• Premium and fees for the full policy term, rather than an invoice installment.\n• Limits, deductibles, settlement basis, exclusions, endorsements, and insured requests.\n• What each alternative improves or gives up, and whether its price is supported by an actual quote.\n\nSuggested next steps\n• Upload the declarations, full policy/endorsements, and any quotes. Binders, invoices, and insured requests can help complete the picture.\n• ${coverageChecklist(profile)[0]}\n\nTo make a specific recommendation, what coverage is being renewed, where is the risk, and what matters most besides price?`;
  const findings: string[] = [], actions: string[] = [], questions: string[] = [];
  for (const doc of docs) {
    const ref = (field: Field) => `[${doc.name}, p. ${field.page}]`;
    const get = (label: string) => doc.fields.find(f => f.label === label);
    const requested = get("Requested change");
    const wind = get("Wind / hail deductible"), dwelling = get("Dwelling limit");
    if (wind && dwelling && /%/.test(wind.value) && /dwelling|coverage a/i.test(wind.value)) {
      const percentage = Number(/([\d.]+)\s*%/.exec(wind.value)?.[1]);
      const limit = amount(dwelling.value);
      if (percentage > 0 && percentage <= 100 && limit > 0) findings.push(`The stated ${wind.value} implies ${dollars(limit * percentage / 100)} of wind/hail deductible at the listed ${dollars(limit)} dwelling limit. Confirm the endorsement's basis and minimums. ${ref(wind)} ${ref(dwelling)}`);
    }
    if (requested) actions.push(`Prioritize the insured's request: “${requested.value}” ${ref(requested)}. Ask for alternatives that satisfy it before considering changes.`);
    if (doc.kind === "Invoice") findings.push(`Treat ${doc.name}'s amount due as billing information until its installment schedule and full policy premium are reconciled; it does not establish a cheaper annual price by itself.`);
    if (doc.kind === "Binder") actions.push(`Check ${doc.name}'s effective/expiration dates, issuing insurer, limits, and outstanding conditions, and obtain the final policy to reconcile any differences.`);
    const roof = get("Roof settlement");
    if (roof && /actual cash value|\bACV\b/i.test(roof.value)) findings.push(`Roof settlement is listed as ${roof.value}; I suggest requesting a replacement-cost alternative and comparing the premium difference and out-of-pocket exposure. ${ref(roof)}`);
    const trigger = get("Coverage trigger");
    if (trigger && /claims.?made/i.test(trigger.value)) {
      findings.push(`The policy is labeled ${trigger.value}. Preserve the retroactive date and confirm reporting/tail terms before replacing it. ${ref(trigger)}`);
      if (!get("Retroactive date")) questions.push(`What retroactive date and extended-reporting options apply to ${doc.name}?`);
    }
  }
  const policyDocs = docs.filter(d => ["Declaration page", "Insurance document", "Binder", "Quote"].includes(d.kind));
  const insureds = [...new Set(docs.flatMap(d => d.fields.filter(f => f.label === "Named insured").map(f => f.value.toLowerCase())))];
  if (insureds.length > 1) findings.unshift("Different named insureds appear in the documents. Separate the accounts or verify the named-insured relationship before combining these policies or comparing quotes.");
  if (context.mixedProducts) findings.unshift("The documents show more than one coverage type. Review each line separately; a lower price for one line does not replace the others.");
  const missing = ["Policy period", "Term premium", "Liability limit", "Deductible"].filter(label => !policyDocs.some(d => d.fields.some(f => f.label === label)));
  if (profile.product === "Homeowners" && !policyDocs.some(d => d.fields.some(f => f.label === "Dwelling limit"))) missing.push("Dwelling limit");
  if (missing.length) findings.push(`Not clearly extracted: ${missing.join(", ")}. Verify these in the original documents; missing text does not prove the coverage is absent.`);
  findings.push("Limits on a declarations page do not establish that they are adequate. The full forms, exclusions, and endorsements still need review.");
  if (profile.product === "Homeowners") questions.push("Do you have a current rebuild estimate, and are roof/contents settled at replacement cost or actual cash value?", "What is the maximum deductible you could comfortably pay after a loss?");
  else if (profile.line === "commercial") questions.push("What are the actual operations, revenue/payroll, locations, loss history, and required contract limits?");
  else questions.push("What limits and deductibles must stay the same, and what exposures or household changes should the review account for?");
  const facts = docs.map(doc => `${doc.name}${doc.sample || /fictional|training data/i.test(doc.text) ? " (fictional sample)" : ""}\n${doc.fields.length ? doc.fields.map(f => `• ${f.label}: ${f.value} [${doc.name}, p. ${f.page}]`).join("\n") : "• No confidently labeled fields found. Review the original wording before making a recommendation."}`).join("\n\n");
  const declarations = docs.filter(d => d.kind === "Declaration page");
  const baselineDoc = declarations.length === 1 ? declarations[0] : undefined;
  const baselineLimits = baselineDoc?.fields.filter(f => /^(?:Dwelling limit|Liability limit|Deductible)$/.test(f.label)) || [];
  const baselineSummary = baselineDoc && baselineLimits.length ? ` Start quote requests with ${baselineLimits.map(f => `${f.label.toLowerCase()} ${f.value} [${baselineDoc.name}, p. ${f.page}]`).join(", ")}, then verify that these limits and deductibles still suit the insured.` : "";
  const recommendation = insureds.length > 1 || context.mixedProducts
    ? "Separate the policies by insured and coverage line before choosing a replacement. I would not treat the documents as one interchangeable policy."
    : `I recommend shopping for equivalent protection before reducing coverage to lower the price.${baselineSummary} Address the concerns below and request alternatives that satisfy the insured's requirements before deciding to switch.`;
  return `My recommendation\n${recommendation}${context.inferred ? ` I am reviewing ${profile.product.toLowerCase()} based on the document heading rather than the workspace's selected coverage focus.` : ""}\n\nPolicy review — documented facts\n${facts}\n\nCoverage concerns and tradeoffs\n${findings.map(f => `• ${f}`).join("\n")}\n\nSuggested actions\n${[...actions, ...coverageChecklist(profile)].map(a => `• ${a}`).join("\n")}\n\nBefore a final recommendation\n${questions.slice(0, 3).map(q => `• ${q}`).join("\n")}\n\nThis is a preliminary review of unverified extracted text. A missing endorsement is a verification item, not proof of an exclusion.${["Homeowners", "Renters", "General liability", "Business owners policy"].includes(profile.product) ? `\nReview reference: ${profile.line === "commercial" ? reviewSources.commercial : reviewSources.home}` : ""}`;
}
