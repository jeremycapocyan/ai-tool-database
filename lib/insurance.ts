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
  const filename = name.toLowerCase().replace(/[_-]/g, " ");
  const heading = text.slice(0, 2000);
  if (/\binvoice\b/.test(filename) || /^(?:.*\b)?invoice\s*$/im.test(heading)) return "Invoice";
  if (/\bbinder\b/.test(filename) || /^(?:.*\b)?binder\s*$/im.test(heading)) return "Binder";
  if (/\b(?:insured|change) request\b/.test(filename) || /^(?:insured|change|endorsement) request\s*$/im.test(heading)) return "Insured request";
  if (/\bquote\b|\bquotation\b/.test(filename) || /^(?:(?:insurance|homeowners|auto|commercial|general|liability|renewal|proposal|premium|business|owners|personal)\s+)*(?:quote|quotation)(?:\s*(?:#|number|no\.|:).*)?\s*$/im.test(heading)) return "Quote";
  const input = `${name}\n${text}`.toLowerCase();
  if (/\binvoice\b|amount due|billing statement/.test(input)) return "Invoice";
  if (/\bbinder\b|temporary evidence/.test(input)) return "Binder";
  if (/declaration|\bdec page/.test(input)) return "Declaration page";
  if (/insured request|change request|please (add|remove|change)|endorsement request/.test(input)) return "Insured request";
  if (/\bquote\b|\bquotation\b/.test(input)) return "Quote";
  return "Insurance document";
}
export function extractFields(text: string): Field[] {
  const rules: [string, RegExp][] = [
    ["Named insured", /(?:named insured|insured name)\s*[:\-]\s*([^\n]{2,100})/i],
    ["Carrier", /(?:insurance company|carrier|insurer)\s*[:\-]\s*([^\n]{2,100})/i],
    ["Policy number", /policy\s*(?:number|no\.?|#)\s*[:\-]?\s*([A-Z0-9][A-Z0-9\- ]{2,45})/i],
    ["Policy period", /(?:policy period|effective dates)\s*[:\-]\s*([^\n]{4,100})/i],
    ["Risk state", /^(?:risk state|state of risk)\s*[:\-]\s*([A-Z]{2})\b/im],
    ["Coverage type", /^(?:coverage type|policy type|line of business)\s*[:\-]\s*([^\n]{2,100})/im],
    ["Term premium", /(?:total policy premium|annual premium|total premium|term premium)\s*[:\-]\s*(\$?\s*[\d,]+(?:\.\d{2})?)/i],
    ["Amount due", /(?:amount due|total due)\s*[:\-]\s*(\$?\s*[\d,]+(?:\.\d{2})?)/i],
    ["Dwelling limit", /(?:coverage a(?:\s*[-–]\s*dwelling)?|dwelling limit)\s*[:\-]\s*(\$?\s*[\d,]+(?:\.\d{2})?)/i],
    ["Liability limit", /(?:general liability limit|personal liability|liability limit)\s*[:\-]\s*([^\n]{2,80})/i],
    ["Deductible", /^(?:all other perils deductible|(?:AOP )?deductible)[ \t]*[:\-][ \t]*([^\n]{1,100})/im],
    ["Wind / hail deductible", /(?:wind\s*(?:and|\/)\s*hail deductible|windstorm deductible)\s*[:\-]\s*([^\n]{1,100})/i],
    ["Roof settlement", /^(?:roof settlement|roof valuation|roof loss settlement)\s*[:\-]\s*([^\n]{2,100})/im],
    ["Personal property valuation", /^(?:personal property valuation|contents settlement)\s*[:\-]\s*([^\n]{2,100})/im],
    ["General aggregate", /^(?:general aggregate|aggregate limit)\s*[:\-]\s*([^\n]{2,100})/im],
    ["Coverage trigger", /^(?:coverage trigger|coverage basis)\s*[:\-]\s*([^\n]{2,100})/im],
    ["Retroactive date", /^retroactive date\s*[:\-]\s*([^\n]{2,100})/im],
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
