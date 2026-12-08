"use client";

import { useEffect, useRef, useState } from "react";
import { ClipboardList, Download, FileText, Plus, Scale, Sparkles, UploadCloud } from "lucide-react";
import { readDocument } from "@/lib/documents";
import { annualCost, matchCarriers, savings, type Doc } from "@/lib/insurance";
import { assessQuoteCoverage } from "@/lib/policy-review";
import { maxFileSize, type Client, type ClientFile, type Policy, type PolicyDetail, type SavedQuote } from "@/lib/workspace-types";
import { api, currency, Dialog, errorText, PolicyForm, prettyDate, QuoteForm } from "./client-forms";
import type { OpenChat } from "./client-directory";

export function PolicyWorkspace({ client, policy, refreshClient, goBack, openChat }: { client: Client; policy: Policy; refreshClient: () => Promise<void>; goBack: () => void; openChat: OpenChat }) {
  const endpoint = `/api/clients/${client.id}/policies/${policy.id}`;
  const [detail, setDetail] = useState<PolicyDetail | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [editPolicy, setEditPolicy] = useState(false);
  const [upload, setUpload] = useState<"Quote" | "Supporting file" | null>(null);
  const [quoteEditor, setQuoteEditor] = useState<{ existing?: SavedQuote; source?: ClientFile } | null>(null);
  const [uploading, setUploading] = useState(false);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [retry, setRetry] = useState(0);
  const uploadLock = useRef(false);
  const fileInput = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const controller = new AbortController();
    setError("");
    api<PolicyDetail>(endpoint, "GET", undefined, controller.signal).then(setDetail).catch(err => { if (!controller.signal.aborted) setError(errorText(err)); });
    return () => controller.abort();
  }, [endpoint, retry]);
  async function refresh() {
    setDetail(await api<PolicyDetail>(endpoint));
    await refreshClient();
  }
  async function saveFile(file: File, kind: "Quote" | "Supporting file") {
    if (uploadLock.current) return;
    uploadLock.current = true;
    setError("");
    setNotice("");
    setUploading(true);
    try {
      if (file.size < 1 || file.size > maxFileSize) throw new Error("Choose a non-empty file up to 10 MB.");
      const ext = file.name.split(".").at(-1)?.toLowerCase();
      if (!ext || !["pdf", "docx", "txt", "csv", "md"].includes(ext)) throw new Error("Choose a PDF, DOCX, TXT, CSV, or MD file.");
      const extracted = await readDocument(file).catch(() => null);
      const form = new FormData();
      form.set("file", file);
      form.set("kind", kind);
      if (extracted) { form.set("text", extracted.text); form.set("pages", String(extracted.pages)); }
      const saved = await api<ClientFile>(`${endpoint}/files`, "POST", form);
      // The original is retained even when browser extraction is unavailable.
      setDetail(value => value ? { ...value, files: [saved, ...value.files] } : value);
      setUpload(null);
      setNotice(extracted ? "Original file saved with source references." : "Original file saved. The assistant could not extract text. Review the original or upload a searchable copy.");
      if (kind === "Quote") setQuoteEditor({ source: saved });
      await refreshClient();
    } catch (err) { setError(errorText(err)); }
    finally { uploadLock.current = false; setUploading(false); }
  }
  const current = detail?.policy || policy;
  const cost = annualCost(Number(current.profile.premium), Number(current.profile.months), Number(current.profile.fees));
  const relatedDocs: Doc[] = (detail?.files || []).map(file => ({ ...file, text: file.fields.map(field => field.evidence).join("\n") }));
  const comparableQuotes = (detail?.quotes || []).filter(quote => assessQuoteCoverage(quote, current.profile, relatedDocs).confirmed);
  const lowest = comparableQuotes.length ? Math.min(...comparableQuotes.map(quote => annualCost(quote.premium, quote.months, quote.fees)!)) : null;
  const difference = cost && lowest ? savings(cost, lowest) : null;
  const markets = matchCarriers(current.profile).filter(carrier => carrier.kind !== "Residual market");
  return <section className="policy-workspace">
    <div className="policy-heading"><div><button className="text-button" onClick={goBack}>All policies & renewals</button><h2>{current.title}</h2><p>{current.profile.product} · {current.profile.state} · {current.profile.months} months{current.effectiveDate && ` · ${prettyDate(`${current.effectiveDate}T12:00:00`)}`}{current.expirationDate && ` to ${prettyDate(`${current.expirationDate}T12:00:00`)}`}</p></div>{!client.archivedAt && <div className="client-header-actions"><button className="button secondary" onClick={() => setEditPolicy(true)}>Edit policy</button><button className="button primary" onClick={() => openChat(current.id)}><Sparkles size={16} />Ask AI about this policy</button></div>}</div>
    {error && <p className="client-error" role="alert">{error}{!detail && <button className="text-button" onClick={() => setRetry(v => v + 1)}>Retry</button>}</p>}
    {notice && <p className="client-notice" role="status">{notice}</p>}
    <div className="policy-stats"><div className="panel"><span>Annualized current cost</span><strong>{cost ? currency(cost) : "—"}</strong><small>Term premium and fees normalized to 12 months</small></div><div className="panel"><span>Potential annual savings</span><strong>{difference && difference.amount > 0 ? currency(difference.amount) : "—"}</strong><small>{difference ? (difference.amount > 0 ? `${difference.percent.toFixed(1)}% below current cost` : "No comparable quote beats the current cost") : "Available after staff confirm comparable terms"}</small></div></div>
    {!detail && !error && <p className="client-empty" role="status">Loading policy records…</p>}
    {detail && <>
      <section className="panel policy-section"><div className="panel-heading"><h2><Scale size={19} /> Quotes</h2>{!client.archivedAt && <div className="client-header-actions"><button className="button secondary small" onClick={() => { setError(""); setUpload("Quote"); }}><UploadCloud size={16} />Upload quote</button><button className="button primary small" onClick={() => setQuoteEditor({})}><Plus size={16} />Enter quote</button></div>}</div>{detail.quotes.length ? <div className="quotes-list">{detail.quotes.map(quote => {
        const annual = annualCost(quote.premium, quote.months, quote.fees)!;
        const comparison = assessQuoteCoverage(quote, current.profile, relatedDocs);
        const source = detail.files.find(file => file.id === quote.fileId);
        const delta = cost !== null && comparison.confirmed ? savings(cost, annual) : null;
        return <article key={quote.id} className="quote-entry"><div className="quote-entry-heading"><h3>{quote.carrier}</h3>{!client.archivedAt && <button className="text-button" onClick={() => setQuoteEditor({ existing: quote })}>Edit quote</button>}</div><div className="quote-values"><strong>{currency(annual)} <small>annualized</small></strong>{delta && <span className="savings">{delta.amount ? `${currency(Math.abs(delta.amount))} ${delta.amount > 0 ? "lower" : "higher"}` : "Same cost"}</span>}</div><p>{currency(quote.premium)} premium · {currency(quote.fees)} fees and taxes · {quote.months} months</p><p>{comparison.confirmed ? "Comparable terms confirmed by staff" : "Coverage equivalence needs review"}</p>{source && <a className="text-button" href={`${endpoint}/files/${source.id}`}><Download size={15} />{source.name}</a>}{quote.deductible && <p>{quote.deductible}</p>}{comparison.warnings.map(warning => <p className="quote-warning" key={warning}>{warning}</p>)}</article>;
      })}</div> : <div className="client-empty"><h3>No quote figures yet</h3><p>Upload the original carrier quote, then enter or verify its premium, term, and fees.</p></div>}</section>
      <section className="panel policy-section"><div className="panel-heading"><h2><FileText size={19} /> Supporting files & originals</h2>{!client.archivedAt && <button className="button secondary small" onClick={() => { setError(""); setUpload("Supporting file"); }}><UploadCloud size={16} />Upload file</button>}</div>{detail.files.length ? <ul className="file-list">{detail.files.map(file => <li key={file.id}><div className="file-row"><span className="client-record-icon"><FileText size={18} /></span><div><strong>{file.name}</strong><small>{file.kind} · {Math.max(1, Math.round(file.size / 1024))} KB {file.pages ? `· ${file.pages} text ${file.pages === 1 ? "section" : "sections"}` : "· Original only"}</small></div><div className="file-actions"><a className="text-button" href={`${endpoint}/files/${file.id}`}><Download size={15} />Download</a>{file.fields.length > 0 && <button className="text-button" aria-expanded={expanded === file.id} onClick={() => setExpanded(expanded === file.id ? null : file.id)}>Sources</button>}{file.kind === "Quote" && !client.archivedAt && !detail.quotes.some(quote => quote.fileId === file.id) && <button className="text-button" onClick={() => setQuoteEditor({ source: file })}>Enter figures</button>}</div></div>{expanded === file.id && <dl className="file-sources">{file.fields.map((field, index) => <div key={index}><dt>{field.label}</dt><dd>{field.value}<small>{file.name}, p. {field.page} · {field.evidence}</small></dd></div>)}</dl>}</li>)}</ul> : <p className="client-empty">Upload a quote, declarations page, binder, or other supporting file for this policy.</p>}</section>
    </>}
    {markets.length > 0 && <div className="client-inline-info policy-section"><strong><ClipboardList size={17} /> Preliminary carrier matches</strong><p>{markets.map(carrier => carrier.name).join(" · ")}</p><p>Confirm underwriting appetite and eligibility with the carrier.</p></div>}
    {editPolicy && <Dialog title="Edit policy or renewal" close={() => setEditPolicy(false)}><PolicyForm initial={current} close={() => setEditPolicy(false)} save={async data => { await api(endpoint, "PATCH", data); await refresh(); setEditPolicy(false); }} /></Dialog>}
    {upload && <Dialog title={upload === "Quote" ? "Upload original quote" : "Upload supporting file"} close={() => { if (!uploading) setUpload(null); }}><form className="client-form" onSubmit={event => { event.preventDefault(); const file = fileInput.current?.files?.[0]; if (file) void saveFile(file, upload); }}><p>Files are stored with {current.title}. PDF, DOCX, TXT, CSV, and MD files up to 10 MB are supported.</p>{error && <p className="client-error" role="alert">{error}</p>}<label className="field">Choose file<input ref={fileInput} type="file" required accept=".pdf,.docx,.txt,.csv,.md" disabled={uploading} /></label><div className="client-form-actions"><button className="button secondary" type="button" disabled={uploading} onClick={() => setUpload(null)}>Cancel</button><button className="button primary" disabled={uploading}><UploadCloud size={17} />{uploading ? "Saving file…" : "Upload original"}</button></div></form></Dialog>}
    {quoteEditor && detail && <Dialog title={quoteEditor.existing ? "Edit quote" : "Verify quote figures"} close={() => setQuoteEditor(null)}><QuoteForm initial={quoteEditor.existing} source={quoteEditor.source} files={detail.files} close={() => setQuoteEditor(null)} save={async data => { const existing = quoteEditor.existing; await api(`${endpoint}/quotes${existing ? `/${existing.id}` : ""}`, existing ? "PATCH" : "POST", data); await refresh(); setQuoteEditor(null); }} /></Dialog>}
  </section>;
}
