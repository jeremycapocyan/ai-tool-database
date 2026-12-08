import { annualCost, classifyDocument, emptyProfile, extractFields, type Profile } from "./insurance";
import { fileExtensions, maxDocumentText, maxFileSize, policyProducts, type Activity, type Client, type ClientInput, type Conversation, type Policy, type PolicyInput, type SavedQuote, type Turn } from "./workspace-types";
import { rows, statement, timestamp, uuid, WorkspaceError, type Database, type FileBucket, type Staff } from "./workspace-platform";

type Values = Record<string, unknown>;
type PolicyRow = Omit<Policy, "profile"> & { profile: string };
type QuoteRow = { id: string; fileId: string | null; figures: string };
const clientColumns = "id, name, contact, email, phone, notes, archived_at AS archivedAt";
const policyColumns = "id, title, profile, effective_date AS effectiveDate, expiration_date AS expirationDate";
const conversationColumns = "id, policy_id AS policyId, title, updated_at AS updatedAt, revision";
const turnColumns = "id, question, answer, mode, sensitive_context AS sensitiveContext, actor, created_at AS createdAt";
const fileColumns = "id, name, kind, size, pages, extracted_text AS text, created_at AS createdAt";
const quoteColumns = "id, file_id AS fileId, figures";
const uuidPattern = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

function missing(): never { throw new WorkspaceError(404, "This record was not found in the selected client or policy."); }
function validObject(value: unknown): Values {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new WorkspaceError(400, "Enter valid record details.");
  return value as Values;
}
function inputText(value: unknown, label: string, max: number, required = false) {
  if (value == null && !required) return "";
  if (typeof value !== "string" || value.trim().length > max || (required && !value.trim())) throw new WorkspaceError(400, `Enter ${label} (${max} characters maximum).`);
  return value.trim();
}
function money(value: unknown, label: string, optional = false) {
  if (value === "" && optional) return "";
  if (typeof value !== "number" && (typeof value !== "string" || !/^\d{1,9}(?:\.\d{1,2})?$/.test(value))) throw new WorkspaceError(400, `Enter a valid ${label}.`);
  const n = Number(value);
  if (!Number.isFinite(n) || n < 0 || n > 999999999 || Math.abs(n * 100 - Math.round(n * 100)) > .0001) throw new WorkspaceError(400, `Enter a valid ${label}.`);
  return String(n);
}
function months(value: unknown) {
  const n = Number(value);
  if (!Number.isInteger(n) || n < 1 || n > 36) throw new WorkspaceError(400, "Enter a term between 1 and 36 months.");
  return String(n);
}
function date(value: unknown) {
  const text = inputText(value, "policy date", 10);
  if (!text) return text;
  const parsed = new Date(`${text}T00:00:00Z`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text) || Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== text) throw new WorkspaceError(400, "Enter a valid policy date.");
  return text;
}
function readClient(value: unknown): ClientInput {
  const input = validObject(value);
  const email = inputText(input.email, "contact email", 254);
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new WorkspaceError(400, "Enter a valid contact email.");
  return { name: inputText(input.name, "client name", 100, true), contact: inputText(input.contact, "contact name", 100), email, phone: inputText(input.phone, "phone number", 40), notes: inputText(input.notes, "client notes", 3000) };
}
function readPolicy(value: unknown): PolicyInput {
  const input = validObject(value);
  const p = validObject(input.profile);
  if (p.line !== "personal" && p.line !== "commercial") throw new WorkspaceError(400, "Select a line of business.");
  const product = policyProducts(p.line).find(name => name === p.product);
  if (!product) throw new WorkspaceError(400, "Select a coverage type.");
  const state = inputText(p.state, "two-letter risk state", 2, true).toUpperCase();
  if (!/^[A-Z]{2}$/.test(state)) throw new WorkspaceError(400, "Enter a two-letter risk state.");
  const effectiveDate = date(input.effectiveDate), expirationDate = date(input.expirationDate);
  if (effectiveDate && expirationDate && expirationDate <= effectiveDate) throw new WorkspaceError(400, "Expiration must follow the effective date.");
  return { title: inputText(input.title, "policy or renewal name", 100, true), effectiveDate, expirationDate, profile: { ...emptyProfile, line: p.line, product, state, premium: money(p.premium ?? "", "current premium", true), fees: money(p.fees ?? 0, "term fees"), months: months(p.months), notes: inputText(p.notes, "coverage notes", 999) } };
}
function readQuote(value: unknown): Omit<SavedQuote, "id"> {
  const input = validObject(value);
  const fileId = input.fileId ? inputText(input.fileId, "quote file", 36) : null;
  if (fileId && !uuidPattern.test(fileId)) missing();
  const premium = Number(money(input.premium, "quote premium")), fees = Number(money(input.fees ?? 0, "term fees")), term = Number(months(input.months));
  if (annualCost(premium, term, fees) === null) throw new WorkspaceError(400, "The quote premium must be greater than zero.");
  return { fileId, carrier: inputText(input.carrier, "carrier name", 100, true), premium, fees, months: term, comparable: input.comparable === true, deductible: inputText(input.deductible, "quote coverage notes", 800) };
}
function policyFrom(row: PolicyRow, client: Client): Policy {
  return { ...row, profile: { ...JSON.parse(row.profile) as Profile, insured: client.name } };
}
function quoteFrom(row: QuoteRow): SavedQuote { return { ...JSON.parse(row.figures), id: row.id, fileId: row.fileId }; }
type FileRow = { id: string; name: string; kind: string; text: string; pages: number; size: number; createdAt: string };

export class ClientStore {
  constructor(private db: Database, private bucket: FileBucket, private staff: Staff) {}

  private event(clientId: string, description: string, now: string) {
    return statement(this.db, "INSERT INTO client_activity VALUES (?, ?, ?, ?, ?)", uuid(), clientId, this.staff.email, description, now);
  }
  async clients(search: string, archived: boolean, offset: number) {
    return rows<Pick<Client, "id" | "name" | "contact" | "email" | "archivedAt">>(this.db,
      `SELECT id, name, contact, email, archived_at AS archivedAt FROM clients WHERE archived_at IS ${archived ? "NOT " : ""}NULL
       AND (instr(lower(name), lower(?)) OR instr(lower(contact), lower(?)) OR instr(lower(email), lower(?)))
       ORDER BY name COLLATE NOCASE, id LIMIT 50 OFFSET ?`, search, search, search, offset);
  }
  async client(id: string, writable = false) {
    const client = await statement(this.db, `SELECT ${clientColumns} FROM clients WHERE id = ?`, id).first<Client>();
    if (!client) missing();
    if (writable && client.archivedAt) throw new WorkspaceError(409, "Restore this client before making changes.");
    return client;
  }
  async saveClient(value: unknown, id?: string) {
    const data = readClient(value);
    const now = timestamp();
    if (id) await this.client(id, true);
    const clientId = id || uuid();
    const values = [data.name, data.contact, data.email, data.phone, data.notes];
    const write = id
      ? statement(this.db, "UPDATE clients SET name=?, contact=?, email=?, phone=?, notes=? WHERE id=?", ...values, clientId)
      : statement(this.db, "INSERT INTO clients (id, name, contact, email, phone, notes, created_at) VALUES (?,?,?,?,?,?,?)", clientId, ...values, now);
    await this.db.batch([write, this.event(clientId, id ? "Updated client profile" : "Created client profile", now)]);
    return this.client(clientId);
  }
  async archive(clientId: string, archived: boolean) {
    const client = await this.client(clientId);
    if (Boolean(client.archivedAt) === archived) return client;
    const now = timestamp();
    await this.db.batch([statement(this.db, "UPDATE clients SET archived_at=? WHERE id=?", archived ? now : null, clientId), this.event(clientId, archived ? "Archived client profile" : "Restored client profile", now)]);
    return this.client(clientId);
  }
  async detail(clientId: string) {
    const client = await this.client(clientId);
    const [policies, conversations, activity] = await Promise.all([
      rows<PolicyRow>(this.db, `SELECT ${policyColumns} FROM policies WHERE client_id=? ORDER BY effective_date DESC, created_at DESC`, clientId),
      rows<Conversation>(this.db, `SELECT ${conversationColumns} FROM conversations WHERE client_id=? ORDER BY updated_at DESC, id`, clientId),
      rows<Activity>(this.db, "SELECT id, actor, description, created_at AS createdAt FROM client_activity WHERE client_id=? ORDER BY created_at DESC, id DESC LIMIT 200", clientId),
    ]);
    return { client, policies: policies.map(row => policyFrom(row, client)), conversations, activity };
  }
  async policy(client: Client, policyId: string) {
    const row = await statement(this.db, `SELECT ${policyColumns} FROM policies WHERE client_id=? AND id=?`, client.id, policyId).first<PolicyRow>();
    if (!row) missing();
    return policyFrom(row, client);
  }
  async savePolicy(clientId: string, value: unknown, id?: string) {
    const client = await this.client(clientId, true);
    const prior = id ? await this.policy(client, id) : null;
    const policy = readPolicy(value);
    const idOrNew = id || uuid();
    const now = timestamp();
    const values = [policy.title, JSON.stringify(policy.profile), policy.effectiveDate, policy.expirationDate];
    const write = id
      ? statement(this.db, "UPDATE policies SET title=?, profile=?, effective_date=?, expiration_date=? WHERE client_id=? AND id=?", ...values, clientId, id)
      : statement(this.db, "INSERT INTO policies (id, client_id, title, profile, effective_date, expiration_date, created_at) VALUES (?,?,?,?,?,?,?)", idOrNew, clientId, ...values, now);
    const commands = [write, this.event(clientId, `${id ? "Updated" : "Added"} policy or renewal: ${policy.title}`, now)];
    if (prior && (JSON.stringify({ ...prior.profile, insured: "" }) !== values[1] || prior.effectiveDate !== policy.effectiveDate || prior.expirationDate !== policy.expirationDate)) {
      commands.push(statement(this.db, "UPDATE client_quotes SET figures=json_set(figures, '$.comparable', json('false')) WHERE client_id=? AND policy_id=?", clientId, idOrNew));
    }
    await this.db.batch(commands);
    return this.policy(client, idOrNew);
  }
  async files(clientId: string, policyId: string) {
    return rows<FileRow>(this.db, `SELECT ${fileColumns} FROM client_files WHERE client_id=? AND policy_id=? ORDER BY created_at DESC, id`, clientId, policyId);
  }
  async quotes(clientId: string, policyId: string) {
    return (await rows<QuoteRow>(this.db, `SELECT ${quoteColumns} FROM client_quotes WHERE client_id=? AND policy_id=? ORDER BY created_at DESC, id`, clientId, policyId)).map(quoteFrom);
  }
  async policyDetail(clientId: string, policyId: string) {
    const policy = await this.policy(await this.client(clientId), policyId);
    const [files, quotes] = await Promise.all([this.files(clientId, policyId), this.quotes(clientId, policyId)]);
    return { policy, files: files.map(({ text, ...file }) => ({ ...file, fields: extractFields(text) })), quotes };
  }
  async upload(clientId: string, policyId: string, form: FormData) {
    const policy = await this.policy(await this.client(clientId, true), policyId);
    const file = form.get("file");
    if (!(file instanceof File) || !file.size || file.size > maxFileSize) throw new WorkspaceError(400, "Choose a non-empty file of up to 10 MB.");
    const name = inputText(file.name.replace(/[\x00-\x1f\x7f]/g, ""), "file name", 250, true);
    const ext = name.split(".").at(-1)?.toLowerCase() || "";
    if (!fileExtensions.includes(ext)) throw new WorkspaceError(400, "Upload a PDF, DOCX, TXT, CSV, or MD file.");
    const bytes = await file.arrayBuffer();
    const prefix = new Uint8Array(bytes, 0, Math.min(5, bytes.byteLength));
    if (ext === "pdf" && new TextDecoder().decode(prefix) !== "%PDF-" || ext === "docx" && (prefix[0] !== 80 || prefix[1] !== 75)) throw new WorkspaceError(400, "The file content does not match its extension.");
    const text = inputText(form.get("text"), "extracted text", maxDocumentText);
    const pages = text ? Number(form.get("pages")) : 0;
    if (!Number.isInteger(pages) || pages < 0 || pages > 50 || (text && !pages)) throw new WorkspaceError(400, "The extracted document has an invalid page count.");
    const kind = form.get("kind") === "Quote" ? "Quote" : classifyDocument(text, name);
    const id = uuid(), now = timestamp(), key = `${clientId}/${policyId}/${id}`;
    await this.bucket.put(key, bytes);
    try {
      await this.db.batch([
        statement(this.db, "INSERT INTO client_files VALUES (?,?,?,?,?,?,?,?,?,?)", id, clientId, policyId, name, kind, text, file.size, pages, key, now),
        this.event(clientId, `Uploaded ${kind.toLowerCase()} to ${policy.title}: ${name}`, now),
      ]);
    } catch (error) {
      // An ambiguous database response may mean the batch committed. Only clean up a confirmed orphan.
      const saved = await statement(this.db, "SELECT id FROM client_files WHERE object_key=?", key).first().catch(() => undefined);
      if (saved === null) await this.bucket.delete(key).catch(() => undefined);
      if (!saved) throw error;
    }
    return { id, name, kind, size: file.size, pages, fields: extractFields(text), createdAt: now };
  }
  async download(clientId: string, policyId: string, fileId: string) {
    const file = await statement(this.db, "SELECT name, object_key AS key, size FROM client_files WHERE client_id=? AND policy_id=? AND id=?", clientId, policyId, fileId).first<{ name: string; key: string; size: number }>();
    if (!file) missing();
    const object = await this.bucket.get(file.key);
    if (!object?.body) missing();
    return { ...file, body: object.body };
  }
  async saveQuote(clientId: string, policyId: string, value: unknown, id?: string) {
    const policy = await this.policy(await this.client(clientId, true), policyId);
    const input = readQuote(value);
    if (id && !await statement(this.db, "SELECT id FROM client_quotes WHERE client_id=? AND policy_id=? AND id=?", clientId, policyId, id).first()) missing();
    const { fileId, ...figures } = input;
    if (fileId && !await statement(this.db, "SELECT id FROM client_files WHERE client_id=? AND policy_id=? AND id=? AND kind='Quote'", clientId, policyId, fileId).first()) missing();
    const quoteId = id || uuid(), now = timestamp();
    const write = id
      ? statement(this.db, "UPDATE client_quotes SET file_id=?, figures=? WHERE client_id=? AND policy_id=? AND id=?", fileId, JSON.stringify(figures), clientId, policyId, id)
      : statement(this.db, "INSERT INTO client_quotes VALUES (?,?,?,?,?,?)", quoteId, clientId, policyId, fileId, JSON.stringify(figures), now);
    await this.db.batch([write, this.event(clientId, `${id ? "Updated" : "Added"} ${figures.carrier} quote for ${policy.title}`, now)]);
    return { id: quoteId, ...input };
  }
  async conversation(clientId: string, id: string) {
    const row = await statement(this.db, `SELECT ${conversationColumns} FROM conversations WHERE client_id=? AND id=?`, clientId, id).first<Conversation>();
    if (!row) missing();
    return row;
  }
  async newConversation(clientId: string, policyId: string | null) {
    const client = await this.client(clientId, true);
    if (policyId !== null) await this.policy(client, policyId);
    const id = uuid(), now = timestamp();
    await this.db.batch([
      statement(this.db, "INSERT INTO conversations (id, client_id, policy_id, title, created_at, updated_at) VALUES (?,?,?,?,?,?)", id, clientId, policyId, "New conversation", now, now),
      this.event(clientId, "Started a conversation", now),
    ]);
    return this.conversation(clientId, id);
  }
  async turns(clientId: string, conversationId: string, limit: number, before = 2147483647) {
    const result = await rows<Turn & { revision: number }>(this.db, `SELECT ${turnColumns}, revision FROM conversation_turns WHERE client_id=? AND conversation_id=? AND revision < ? ORDER BY revision DESC LIMIT ?`, clientId, conversationId, before, limit);
    return result.reverse().map(turn => ({ ...turn, sensitiveContext: Boolean(turn.sensitiveContext) }));
  }
  async saveTurn(clientId: string, conversation: Conversation, id: string, question: string, answer: string, mode: string, sensitiveContext: boolean) {
    await this.client(clientId, true);
    const now = timestamp();
    await this.db.batch([
      statement(this.db, `INSERT INTO conversation_turns SELECT ?, c.client_id, c.id, c.revision+1, ?, ?, ?, ?, ?, ?
        FROM conversations c JOIN clients ON clients.id=c.client_id WHERE c.client_id=? AND c.id=? AND c.revision=? AND clients.archived_at IS NULL ON CONFLICT(id) DO NOTHING`, id, question, answer, mode, sensitiveContext ? 1 : 0, this.staff.email, now, clientId, conversation.id, conversation.revision),
      statement(this.db, `UPDATE conversations SET title=CASE WHEN revision=0 THEN ? ELSE title END, updated_at=?, revision=revision+1
        WHERE client_id=? AND id=? AND revision=? AND EXISTS (SELECT 1 FROM conversation_turns WHERE id=? AND client_id=? AND conversation_id=? AND revision=conversations.revision+1)`, question.replace(/\s+/g, " ").slice(0, 90), now, clientId, conversation.id, conversation.revision, id, clientId, conversation.id),
    ]);
    const result = await this.turn(clientId, conversation.id, id);
    if (!result) throw new WorkspaceError(409, "Another staff member changed this conversation. Refresh the conversation and resend your question.");
    return result;
  }
  async turn(clientId: string, conversationId: string, id: string) {
    const row = await statement(this.db, `SELECT ${turnColumns}, revision FROM conversation_turns WHERE client_id=? AND conversation_id=? AND id=?`, clientId, conversationId, id).first<Turn & { revision: number }>();
    return row ? { ...row, sensitiveContext: Boolean(row.sensitiveContext) } : null;
  }
}
