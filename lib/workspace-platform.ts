export type SqlValue = string | number | null;
export interface Statement {
  bind(...values: SqlValue[]): Statement;
  first<T>(): Promise<T | null>;
  all<T>(): Promise<{ results: T[] }>;
  run(): Promise<unknown>;
}
export interface Database {
  prepare(query: string): Statement;
  batch(statements: Statement[]): Promise<unknown>;
}
export interface FileBucket {
  put(key: string, bytes: ArrayBuffer): Promise<unknown>;
  get(key: string): Promise<{ body: BodyInit | null } | null>;
  delete(key: string): Promise<unknown>;
}
export interface WorkspaceEnv {
  DB?: Database;
  CLIENT_FILES?: FileBucket;
  SITE_ORIGIN?: string;
  WORKOS_API_KEY?: string;
  WORKOS_CLIENT_ID?: string;
  WORKOS_ORGANIZATION_ID?: string;
  OPENAI_API_KEY?: string;
  OPENAI_MODEL?: string;
}
export type Staff = { id: string; email: string };
export const privateHeaders = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff", "Referrer-Policy": "no-referrer" };
export function json(body: unknown, status = 200, headers: Record<string, string> = {}) {
  return Response.json(body, { status, headers: { ...privateHeaders, ...headers } });
}
export class WorkspaceError extends Error {
  constructor(public status: number, message: string) { super(message); }
}
export function statement(db: Database, sql: string, ...values: SqlValue[]) { return db.prepare(sql).bind(...values); }
export async function rows<T>(db: Database, sql: string, ...values: SqlValue[]) {
  return (await statement(db, sql, ...values).all<T>()).results;
}
export function uuid() { return crypto.randomUUID(); }
export function timestamp() { return new Date().toISOString(); }
