"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { ClipboardList, LoaderCircle, MessageSquare, Plus, Search, Send, Sparkles } from "lucide-react";
import { AdvisorAnswer } from "./advisor-answer";
import { api, dateTime, errorText, RequestError } from "./client-forms";
import type { Client, ClientDetail, Conversation, Turn } from "@/lib/workspace-types";

type ChatPage = { conversation: Conversation; turns: Turn[]; older: number | null };
export type ChatSelection = { policyId: string | null; thread: Conversation | null; key: number };
const casePrompts = ["Review this policy and its documents", "Compare the quotes for this policy", "Which Centex carriers could fit this risk?"];
const generalPrompts = ["What should I check before an insurance renewal?", "How do insurance deductibles work?", "What details do I need for a new insurance quote?"];

export function AssistantClientPicker({ choose }: { choose: (id: string) => void }) {
  const [query, setQuery] = useState("");
  const [clients, setClients] = useState<Pick<Client, "id" | "name" | "contact">[] | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    const controller = new AbortController();
    const timeout = setTimeout(() => {
      setError("");
      api<Pick<Client, "id" | "name" | "contact">[]>(`/api/clients?q=${encodeURIComponent(query)}`, "GET", undefined, controller.signal).then(setClients).catch(err => { if (!controller.signal.aborted) setError(errorText(err)); });
    }, 200);
    return () => { clearTimeout(timeout); controller.abort(); };
  }, [query]);
  return <div className="chat-client-picker"><label className="client-search"><Search size={17} /><input aria-label="Find a client for the assistant" placeholder="Find an active client" value={query} onChange={event => { setClients(null); setQuery(event.target.value); }} /></label>{error ? <p className="client-error" role="alert">{error}</p> : clients === null ? <p role="status">Loading clients…</p> : !clients.length ? <p>{query ? "No active clients match that search." : "Create a client profile in Clients to start a conversation."}</p> : <ul>{clients.map(client => <li key={client.id}><button className="button secondary" onClick={() => choose(client.id)}>{client.name}{client.contact && <small>{client.contact}</small>}</button></li>)}</ul>}</div>;
}

export function ClientAssistant({ detail, selection, aiConfigured, onScope, onSaved, openProfile }: { detail: ClientDetail; selection: ChatSelection; aiConfigured: boolean; onScope: (policyId: string | null, thread?: Conversation) => void; onSaved: (thread: Conversation) => void; openProfile: () => void }) {
  const { client, policies, conversations } = detail;
  const policy = policies.find(item => item.id === selection.policyId);
  const endpoint = `/api/clients/${client.id}/conversations`;
  const [thread, setThread] = useState(selection.thread);
  const [turns, setTurns] = useState<Turn[]>([]);
  const [older, setOlder] = useState<number | null>(null);
  const [draft, setDraft] = useState("");
  const [pending, setPending] = useState("");
  const [error, setError] = useState("");
  const [warning, setWarning] = useState("");
  const [consent, setConsent] = useState(false);
  const [guided, setGuided] = useState(!aiConfigured);
  const [loading, setLoading] = useState(!!selection.thread);
  const [refresh, setRefresh] = useState(0);
  const locked = useRef(false);
  const active = useRef(false);
  const sendController = useRef<AbortController | null>(null);
  const sendId = useRef<{ question: string; id: string } | null>(null);
  const latest = useRef<HTMLDivElement>(null);
  useEffect(() => { active.current = true; return () => { active.current = false; sendController.current?.abort(); }; }, []);
  useEffect(() => {
    const target = selection.thread;
    if (!target) return;
    const abort = new AbortController();
    setLoading(true);
    setError("");
    api<ChatPage>(`${endpoint}/${target.id}`, "GET", undefined, abort.signal).then(result => { setThread(result.conversation); setTurns(result.turns); setOlder(result.older); }).catch(err => { if (!abort.signal.aborted) setError(errorText(err)); }).finally(() => { if (!abort.signal.aborted) setLoading(false); });
    return () => abort.abort();
  }, [selection.thread, endpoint, refresh]);
  useEffect(() => { latest.current?.scrollIntoView({ block: "nearest" }); }, [turns.length, pending]);
  async function loadOlder() {
    if (!thread || !older) return;
    const target = older;
    try { const result = await api<ChatPage>(`${endpoint}/${thread.id}?before=${target}`); if (active.current) { setTurns(current => [...result.turns.filter(turn => !current.some(item => item.id === turn.id)), ...current]); setOlder(result.older); } }
    catch (err) { setError(errorText(err)); }
  }
  async function send(question: string) {
    const value = question.trim();
    if (!value || locked.current || loading || client.archivedAt) return;
    const abort = new AbortController();
    sendController.current = abort;
    locked.current = true;
    setError(""); setWarning(""); setDraft(""); setPending(value);
    let target = thread;
    try {
      if (!target) { target = await api<Conversation>(endpoint, "POST", { policyId: selection.policyId }, abort.signal); setThread(target); onSaved(target); }
      if (!sendId.current || sendId.current.question !== value) sendId.current = { id: crypto.randomUUID(), question: value };
      const response = await api<{ turn: Turn; conversation: Conversation; warning?: string }>(`${endpoint}/${target.id}`, "POST", { ...sendId.current, revision: target.revision, documentConsent: consent, guided }, abort.signal);
      if (!active.current) return;
      onSaved(response.conversation);
      setThread(response.conversation);
      setTurns(items => items.some(item => item.id === response.turn.id) ? items : [...items, response.turn]);
      if (response.warning) setWarning(response.warning);
      sendId.current = null;
    } catch (err) {
      if (!active.current || abort.signal.aborted) return;
      setDraft(value);
      setError(errorText(err));
      if (err instanceof RequestError && err.status === 409 && target) {
        try { const result = await api<ChatPage>(`${endpoint}/${target.id}`, "GET", undefined, abort.signal); if (active.current) { setThread(result.conversation); setTurns(result.turns); setOlder(result.older); } }
        catch { /* The original conflict remains visible. */ }
      }
    } finally { locked.current = false; if (active.current) setPending(""); }
  }
  function submit(event: FormEvent) { event.preventDefault(); void send(draft); }
  const prompts = policy ? casePrompts : generalPrompts;
  return <div className="assistant-layout client-chat-layout">
    <section className="chat-panel client-chat-panel" aria-label="Client conversation">
      <div className="chat-top"><span className="sparkle-box"><Sparkles size={19} /></span><div><strong>{client.name}</strong><small>{policy?.title || "Client-level chat"}</small></div>{!client.archivedAt && <button className="button secondary small chat-new" onClick={() => onScope(selection.policyId)}><Plus size={16} /> New conversation</button>}</div>
      <div className="chat-messages" aria-live="polite">
        {older && <button className="button secondary small" onClick={() => void loadOlder()}>Load earlier messages</button>}
        {loading ? <p className="client-empty" role="status">Loading conversation…</p> : !turns.length && !pending && !error ? <div className="chat-empty"><span className="large-sparkle"><Sparkles size={30} /></span><h2>{policy ? "Review this policy" : "Start a client conversation"}</h2><p>{policy ? "Ask about coverage, compare quotes, or review the files saved for this policy." : "Ask a general insurance question. Select a policy or renewal to review its files and quotes."}</p>{!client.archivedAt && <div className="question-list">{prompts.map(prompt => <button key={prompt} onClick={() => void send(prompt)}>{prompt}</button>)}</div>}</div> : null}
        {!loading && turns.map(turn => <div key={turn.id}><div className="message user"><div><div className="message-byline">{turn.actor} · {dateTime(turn.createdAt)}</div><p className="message-text">{turn.question}</p></div></div><div className="message assistant"><span className="message-avatar"><Sparkles size={16} /></span><div><div className="message-byline">Coverage Copilot <small>{turn.mode === "ai" ? "AI answer" : "Guided answer"}</small></div><div className="message-text"><AdvisorAnswer content={turn.answer} /></div></div></div></div>)}
        {pending && <><div className="message user"><div><p className="message-text">{pending}</p></div></div><p className="thinking" role="status"><LoaderCircle className="spin" size={17} />Preparing a response…</p></>}
        <div ref={latest} />
      </div>
      {error && <div className="client-error chat-error" role="alert">{error}{!turns.length && selection.thread && <button className="text-button" onClick={() => setRefresh(v => v + 1)}>Reload</button>}</div>}
      {warning && <p className="client-notice chat-error" role="status">{warning}</p>}
      {client.archivedAt ? <p className="client-notice chat-error">Restore this client to send new messages.</p> : <div className="chat-input"><form className="composer client-composer" onSubmit={submit}><textarea aria-label="Ask an insurance question" placeholder={policy ? "Ask about this policy, its files, or its quotes…" : "Ask a general insurance question for this client…"} value={draft} onChange={event => setDraft(event.target.value)} maxLength={6000} rows={2} onKeyDown={event => { if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) { event.preventDefault(); void send(draft); } }} /><button type="submit" className="send-button" aria-label="Send question" disabled={!draft.trim() || !!pending || loading}><Send size={17} /></button></form><p>Insurance guidance and quote comparison. Confirm terms with the carrier.</p></div>}
    </section>
    <aside className="context-panel client-chat-context">
      <div className="section-title"><h3>Case context</h3><ClipboardList size={18} /></div>
      <div className="context-block"><button className="text-button" onClick={openProfile}>Open client profile</button><label className="field">Policy or renewal<select value={selection.policyId || ""} onChange={event => onScope(event.target.value || null)}><option value="">Client-level chat</option>{policies.map(item => <option key={item.id} value={item.id}>{item.title}</option>)}</select></label><p>{policy ? "Questions in this conversation use this policy or renewal." : "Choose a policy before reviewing its files or quotes."}</p></div>
      {aiConfigured && !client.archivedAt && <div className="context-block"><label className="checkbox-label"><input type="checkbox" checked={guided} disabled={!!pending} onChange={event => setGuided(event.target.checked)} />Use guided assistance</label><p className="fineprint">AI questions can send the client name, selected policy details, quote figures, and conversation context to OpenAI.</p>{policy && !guided && <><label className="checkbox-label"><input type="checkbox" checked={consent} disabled={!!pending} onChange={event => setConsent(event.target.checked)} />Share extracted policy and quote text with OpenAI for this conversation</label><p className="fineprint">Use guided assistance for a file review that stays within the workspace.</p></>}</div>}
      <div className="context-block"><h3>Saved conversations</h3>{!conversations.length ? <p>Start a conversation to build this client’s history.</p> : <ul className="thread-list">{conversations.map(item => <li key={item.id}><button className="context-doc" aria-current={thread?.id === item.id ? "true" : undefined} onClick={() => onScope(item.policyId, item)}><MessageSquare size={16} /><span>{item.title}<small>{policies.find(p => p.id === item.policyId)?.title || "Client-level chat"}</small></span></button></li>)}</ul>}</div>
    </aside>
  </div>;
}
