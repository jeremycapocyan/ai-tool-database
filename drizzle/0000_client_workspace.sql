CREATE TABLE clients (
  id TEXT PRIMARY KEY, name TEXT NOT NULL, contact TEXT NOT NULL, email TEXT NOT NULL,
  phone TEXT NOT NULL, notes TEXT NOT NULL, archived_at TEXT, created_at TEXT NOT NULL
);
--> statement-breakpoint
CREATE TABLE policies (
  id TEXT PRIMARY KEY, client_id TEXT NOT NULL REFERENCES clients(id), title TEXT NOT NULL,
  profile TEXT NOT NULL, effective_date TEXT NOT NULL, expiration_date TEXT NOT NULL, created_at TEXT NOT NULL,
  UNIQUE(client_id, id)
);
--> statement-breakpoint
CREATE TABLE client_files (
  id TEXT PRIMARY KEY, client_id TEXT NOT NULL, policy_id TEXT NOT NULL, name TEXT NOT NULL,
  kind TEXT NOT NULL, extracted_text TEXT NOT NULL, size INTEGER NOT NULL, pages INTEGER NOT NULL,
  object_key TEXT NOT NULL UNIQUE, created_at TEXT NOT NULL,
  FOREIGN KEY (client_id, policy_id) REFERENCES policies(client_id, id), UNIQUE(client_id, policy_id, id)
);
--> statement-breakpoint
CREATE TABLE client_quotes (
  id TEXT PRIMARY KEY, client_id TEXT NOT NULL, policy_id TEXT NOT NULL, file_id TEXT,
  figures TEXT NOT NULL, created_at TEXT NOT NULL,
  FOREIGN KEY (client_id, policy_id) REFERENCES policies(client_id, id),
  FOREIGN KEY (client_id, policy_id, file_id) REFERENCES client_files(client_id, policy_id, id)
);
--> statement-breakpoint
CREATE TABLE conversations (
  id TEXT PRIMARY KEY, client_id TEXT NOT NULL REFERENCES clients(id), policy_id TEXT,
  title TEXT NOT NULL, created_at TEXT NOT NULL, updated_at TEXT NOT NULL, revision INTEGER NOT NULL DEFAULT 0,
  FOREIGN KEY (client_id, policy_id) REFERENCES policies(client_id, id), UNIQUE(client_id, id)
);
--> statement-breakpoint
CREATE TABLE conversation_turns (
  id TEXT PRIMARY KEY, client_id TEXT NOT NULL, conversation_id TEXT NOT NULL, revision INTEGER NOT NULL,
  question TEXT NOT NULL, answer TEXT NOT NULL, mode TEXT NOT NULL,
  sensitive_context INTEGER NOT NULL, actor TEXT NOT NULL, created_at TEXT NOT NULL,
  FOREIGN KEY (client_id, conversation_id) REFERENCES conversations(client_id, id), UNIQUE(conversation_id, revision)
);
--> statement-breakpoint
CREATE TABLE client_activity (
  id TEXT PRIMARY KEY, client_id TEXT NOT NULL REFERENCES clients(id),
  actor TEXT NOT NULL, description TEXT NOT NULL, created_at TEXT NOT NULL
);
--> statement-breakpoint
CREATE TABLE staff_sessions (
  token_hash TEXT PRIMARY KEY, user_id TEXT NOT NULL, membership_id TEXT NOT NULL,
  staff_email TEXT NOT NULL, expires_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE INDEX clients_name ON clients(name COLLATE NOCASE);
--> statement-breakpoint
CREATE INDEX conversations_client ON conversations(client_id, updated_at DESC);
--> statement-breakpoint
CREATE INDEX client_activity_client ON client_activity(client_id, created_at DESC);
--> statement-breakpoint
CREATE INDEX client_files_policy ON client_files(client_id, policy_id);
--> statement-breakpoint
CREATE INDEX client_quotes_policy ON client_quotes(client_id, policy_id);
