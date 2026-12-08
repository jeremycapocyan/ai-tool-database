"use client";

import { useEffect, useRef, useState } from "react";
import { Archive, Building2, ChevronRight, ClipboardList, FileText, History, MessageSquare, Plus, Search, Sparkles } from "lucide-react";
import type { Client, ClientDetail, Conversation, Policy } from "@/lib/workspace-types";
import { api, ClientForm, currency, dateTime, Dialog, errorText, PolicyForm, prettyDate } from "./client-forms";
import { PolicyWorkspace } from "./policy-workspace";

type Listing = Pick<Client, "id" | "name" | "contact" | "email" | "archivedAt">;
export type OpenChat = (policyId?: string | null, conversation?: Conversation) => void;

export function ClientDirectory({ open }: { open: (id: string) => void }) {
  const [query, setQuery] = useState("");
  const [archived, setArchived] = useState(false);
  const [page, setPage] = useState(0);
  const [clients, setClients] = useState<Listing[] | null>(null);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    const timeout = setTimeout(() => {
      setClients(null);
      setError("");
      const params = new URLSearchParams({ q: query, archived: archived ? "1" : "0", offset: String(page * 50) });
      api<Listing[]>(`/api/clients?${params}`, "GET", undefined, controller.signal).then(setClients).catch(err => { if (!controller.signal.aborted) setError(errorText(err)); });
    }, 180);
    return () => { clearTimeout(timeout); controller.abort(); };
  }, [query, archived, page, retry]);
  return <>
    <div className="page-heading client-page-heading"><div><p className="eyebrow">CENTEX WORKSPACE</p><h1>Clients</h1><p>Manage client profiles, policies, quotes, and conversations.</p></div><button className="button primary" onClick={() => setCreating(true)}><Plus size={18} />New client</button></div>
    <section className="panel directory-panel" aria-label="Client directory">
      <div className="client-toolbar"><label className="client-search"><Search size={18} /><input aria-label="Search clients" placeholder="Search by name, contact, or email" value={query} onChange={event => { setPage(0); setQuery(event.target.value); }} /></label><div className="client-tabs" aria-label="Client status"><button aria-pressed={!archived} onClick={() => { setPage(0); setArchived(false); }}>Active</button><button aria-pressed={archived} onClick={() => { setPage(0); setArchived(true); }}>Archived</button></div></div>
      {error ? <div className="client-empty"><p role="alert">{error}</p><button className="button secondary" onClick={() => setRetry(v => v + 1)}>Retry</button></div> : !clients ? <p className="client-empty" role="status">Loading clients…</p> : clients.length ? <ul className="client-list">{clients.map(client => <li key={client.id}><button onClick={() => open(client.id)}><span className="client-record-icon"><Building2 size={20} /></span><span><strong>{client.name}</strong>{(client.contact || client.email) && <small>{[client.contact, client.email].filter(Boolean).join(" · ")}</small>}</span><ChevronRight size={17} className="client-row-chevron" /></button></li>)}</ul> : <div className="client-empty"><span className="client-record-icon"><Building2 size={24} /></span><h2>{query ? "No matching clients" : archived ? "No archived clients" : "Create your first client"}</h2><p>{query ? "Try another name, contact, or email." : archived ? "Archived client profiles appear here for staff to review or restore." : "Start with a name. You can add contact details and policies when you have them."}</p>{!query && !archived && <button className="button secondary" onClick={() => setCreating(true)}><Plus size={16} />New client</button>}</div>}
      {!!clients && (page > 0 || clients.length === 50) && <div className="client-pagination"><button className="button secondary small" disabled={!page} onClick={() => setPage(v => v - 1)}>Previous</button><span>Page {page + 1}</span><button className="button secondary small" disabled={clients.length < 50} onClick={() => setPage(v => v + 1)}>Next</button></div>}
    </section>
    {creating && <Dialog title="New client" close={() => setCreating(false)}><ClientForm close={() => setCreating(false)} save={async data => { const client = await api<Client>("/api/clients", "POST", data); open(client.id); }} /></Dialog>}
  </>;
}

export function ClientProfile({ detail, reload, openChat, back }: { detail: ClientDetail; reload: () => Promise<void>; openChat: OpenChat; back: () => void }) {
  const { client, policies, conversations, activity } = detail;
  const endpoint = `/api/clients/${client.id}`;
  const [section, setSection] = useState<"policies" | "conversations" | "activity">("policies");
  const [policyId, setPolicyId] = useState<string | null>(null);
  const [editClient, setEditClient] = useState(false);
  const [addPolicy, setAddPolicy] = useState(false);
  const [archiveOpen, setArchiveOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const locked = useRef(false);
  const [error, setError] = useState("");
  const viewPolicy = policies.find(policy => policy.id === policyId);
  async function archiveClient() {
    if (locked.current) return;
    locked.current = true;
    setBusy(true);
    setError("");
    try { await api(`${endpoint}/archive`, "PATCH", { archived: !client.archivedAt }); await reload(); setArchiveOpen(false); }
    catch (err) { setError(errorText(err)); }
    finally { locked.current = false; setBusy(false); }
  }
  return <>
    <div className="client-path"><button className="text-button" onClick={back}>Clients</button><ChevronRight size={14} /><span>{client.name}</span></div>
    <div className="client-profile-header panel"><span className="client-profile-icon"><Building2 size={27} /></span><div className="client-profile-title"><p className="eyebrow">CLIENT PROFILE</p><h1>{client.name}</h1>{client.archivedAt && <span className="client-chip">Archived</span>}{(client.contact || client.email || client.phone) && <p>{[client.contact, client.email, client.phone].filter(Boolean).join(" · ")}</p>}</div><div className="client-header-actions">{!client.archivedAt && <><button className="button secondary" onClick={() => setEditClient(true)}>Edit profile</button><button className="button primary" onClick={() => openChat()}><Sparkles size={16} />Ask AI about this client</button></>}<button className="button secondary" onClick={() => { setError(""); setArchiveOpen(true); }}><Archive size={16} />{client.archivedAt ? "Restore" : "Archive"}</button></div>{client.notes && <p className="client-profile-notes">{client.notes}</p>}</div>
    <div className="client-tabs profile-tabs" aria-label="Client profile sections">{([['policies', 'Policies & renewals', ClipboardList], ['conversations', 'Conversations', MessageSquare], ['activity', 'Activity', History]] as const).map(([value, label, Icon]) => <button key={value} aria-pressed={section === value} onClick={() => setSection(value)}><Icon size={17} />{label}</button>)}</div>
    {section === "policies" && (viewPolicy ? <PolicyWorkspace key={viewPolicy.id} client={client} policy={viewPolicy} refreshClient={reload} goBack={() => setPolicyId(null)} openChat={openChat} /> : <section className="panel"><div className="panel-heading"><h2>Policies & renewals</h2>{!client.archivedAt && <button className="button primary small" onClick={() => setAddPolicy(true)}><Plus size={16} />Add policy or renewal</button>}</div>{!policies.length ? <div className="client-empty"><span className="client-record-icon"><FileText size={23} /></span><h3>No policies yet</h3><p>Add a policy or renewal to keep its quotes and documents together.</p></div> : <ul className="client-list">{policies.map(policy => <li key={policy.id}><button onClick={() => setPolicyId(policy.id)}><span className="client-record-icon"><FileText size={20} /></span><span><strong>{policy.title}</strong><small>{[policy.profile.product, policy.effectiveDate && prettyDate(`${policy.effectiveDate}T12:00:00`), policy.profile.premium && `${currency(Number(policy.profile.premium))} term premium`].filter(Boolean).join(" · ")}</small></span><ChevronRight size={17} className="client-row-chevron" /></button></li>)}</ul>}</section>)}
    {section === "conversations" && <section className="panel"><div className="panel-heading"><h2>Conversations</h2>{!client.archivedAt && <button className="button secondary small" onClick={() => openChat()}><Plus size={16} />New conversation</button>}</div>{!conversations.length ? <p className="client-empty">Saved conversations with this client will appear here.</p> : <ul className="client-list">{conversations.map(thread => <li key={thread.id}><button onClick={() => openChat(thread.policyId, thread)}><span className="client-record-icon"><MessageSquare size={18} /></span><span><strong>{thread.title}</strong><small>{policies.find(policy => policy.id === thread.policyId)?.title || "Client-level chat"} · {dateTime(thread.updatedAt)}</small></span><ChevronRight size={17} className="client-row-chevron" /></button></li>)}</ul>}</section>}
    {section === "activity" && <section className="panel"><div className="panel-heading"><h2>Recent activity</h2></div>{!activity.length ? <p className="client-empty">Updates for this client will appear here.</p> : <ul className="activity-list">{activity.map(entry => <li key={entry.id}><span className="client-record-icon"><History size={17} /></span><div><strong>{entry.description}</strong><small>{entry.actor} · {dateTime(entry.createdAt)}</small></div></li>)}</ul>}</section>}
    {editClient && <Dialog title="Edit client profile" close={() => setEditClient(false)}><ClientForm initial={client} editing close={() => setEditClient(false)} save={async data => { await api(endpoint, "PATCH", data); await reload(); setEditClient(false); }} /></Dialog>}
    {addPolicy && <Dialog title="Add policy or renewal" close={() => setAddPolicy(false)}><PolicyForm close={() => setAddPolicy(false)} save={async data => { const saved = await api<Policy>(`${endpoint}/policies`, "POST", data); await reload(); setAddPolicy(false); setPolicyId(saved.id); }} /></Dialog>}
    {archiveOpen && <Dialog title={client.archivedAt ? "Restore this client?" : "Archive this client?"} close={() => setArchiveOpen(false)}><div className="client-form"><p>{client.archivedAt ? "Return this record to the active client directory." : "Archive moves the profile out of the active directory. Staff can still open its records and restore it later."}</p>{error && <p className="client-error" role="alert">{error}</p>}<div className="client-form-actions"><button className="button secondary" onClick={() => setArchiveOpen(false)} disabled={busy}>Cancel</button><button className="button primary" onClick={() => void archiveClient()} disabled={busy}>{client.archivedAt ? "Restore client" : "Archive client"}</button></div></div></Dialog>}
  </>;
}
