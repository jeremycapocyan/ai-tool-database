import { products, type Field, type Line, type Product, type Profile, type Quote } from "./insurance";

export type ClientInput = { name: string; contact: string; email: string; phone: string; notes: string };
export type Client = ClientInput & { id: string; archivedAt: string | null };
export type PolicyInput = { title: string; profile: Profile; effectiveDate: string; expirationDate: string };
export type Policy = PolicyInput & { id: string };
export type ClientFile = { id: string; name: string; kind: string; size: number; pages: number; fields: Field[]; createdAt: string };
export type SavedQuote = Quote & { fileId: string | null };
export type Conversation = { id: string; policyId: string | null; title: string; updatedAt: string; revision: number };
export type Turn = { id: string; question: string; answer: string; mode: string; sensitiveContext: boolean; actor: string; createdAt: string };
export type Activity = { id: string; actor: string; description: string; createdAt: string };
export type ClientDetail = { client: Client; policies: Policy[]; conversations: Conversation[]; activity: Activity[] };
export type PolicyDetail = { policy: Policy; files: ClientFile[]; quotes: SavedQuote[] };
export type WorkspaceSession = { email: string; aiConfigured: boolean; demo: boolean };

export const maxFileSize = 10 * 1024 * 1024;
export const maxDocumentText = 150000;
export const fileExtensions = ["pdf", "docx", "txt", "csv", "md"];

const commercialProducts = new Set<Product>(["General liability", "Business owners policy", "Commercial auto", "Workers compensation", "Professional liability"]);
export function policyProducts(line: Line) {
  return products.filter(product => product === "Windstorm" || commercialProducts.has(product) === (line === "commercial"));
}
