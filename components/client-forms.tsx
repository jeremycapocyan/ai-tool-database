"use client";

import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { Check, LoaderCircle, X } from "lucide-react";
import { emptyProfile, type Product } from "@/lib/insurance";
import { policyProducts, type ClientFile, type ClientInput, type Policy, type PolicyInput, type SavedQuote } from "@/lib/workspace-types";

export class RequestError extends Error {
  constructor(message: string, public status: number) { super(message); }
}
export async function api<T>(path: string, method = "GET", value?: object | FormData, signal?: AbortSignal): Promise<T> {
  const form = value instanceof FormData;
  const response = await fetch(path, { method, cache: "no-store", signal, headers: value && !form ? { "Content-Type": "application/json" } : undefined, body: form ? value : value ? JSON.stringify(value) : undefined });
  const data = await response.json().catch(() => null);
  if (!response.ok || data === null) throw new RequestError(data?.error || "The workspace request failed. Please try again.", response.status);
  return data as T;
}
export function errorText(error: unknown) { return error instanceof Error ? error.message : "The workspace request failed. Please try again."; }
export const currency = (value: number) => value.toLocaleString("en-US", { style: "currency", currency: "USD", minimumFractionDigits: 0, maximumFractionDigits: 2 });
export const prettyDate = (value: string) => new Date(value).toLocaleDateString(undefined, { dateStyle: "medium" });
export const dateTime = (value: string) => new Date(value).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });

export function Dialog({ title, close, children }: { title: string; close: () => void; children: ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => { dialog.current?.showModal(); }, []);
  return <dialog className="client-dialog" ref={dialog} onCancel={event => { event.preventDefault(); close(); }} aria-label={title}>
    <header><h2>{title}</h2><button className="icon-button" aria-label="Close dialog" onClick={close}><X size={20} /></button></header>
    {children}
  </dialog>;
}

function FormShell({ children, save, close, label }: { children: (busy: boolean) => ReactNode; save: (data: FormData) => Promise<void>; close: () => void; label: string }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const locked = useRef(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (locked.current) return;
    const values = new FormData(event.currentTarget);
    locked.current = true;
    setBusy(true);
    setError("");
    try { await save(values); }
    catch (err) { setError(errorText(err)); }
    finally { locked.current = false; setBusy(false); }
  }
  return <form className="client-form" onSubmit={submit}>
    {error && <p className="client-error" role="alert">{error}</p>}
    <fieldset disabled={busy}>{children(busy)}</fieldset>
    <div className="client-form-actions"><button type="button" className="button secondary" onClick={close} disabled={busy}>Cancel</button><button className="button primary" disabled={busy}>{busy ? <LoaderCircle size={15} className="spin" /> : <Check size={15} />}{label}</button></div>
  </form>;
}

function str(data: FormData, field: string) { return String(data.get(field) || ""); }
const emptyClient: ClientInput = { name: "", contact: "", email: "", phone: "", notes: "" };
export function ClientForm({ initial = emptyClient, editing, save, close }: { initial?: ClientInput; editing?: boolean; save: (data: ClientInput) => Promise<void>; close: () => void }) {
  return <FormShell save={data => save({ name: str(data, "name"), contact: str(data, "contact"), email: str(data, "email"), phone: str(data, "phone"), notes: str(data, "notes") })} close={close} label={editing ? "Save profile" : "Create client"}>{() => <>
    <label className="field">Individual or business name<input autoFocus required name="name" maxLength={100} defaultValue={initial.name} /></label>
    <label className="field">Contact name<input name="contact" maxLength={100} defaultValue={initial.contact} /></label>
    <div className="form-row"><label className="field">Email<input type="email" name="email" maxLength={254} defaultValue={initial.email} /></label><label className="field">Phone<input type="tel" name="phone" maxLength={40} defaultValue={initial.phone} /></label></div>
    <label className="field">Client notes<textarea name="notes" rows={4} maxLength={3000} defaultValue={initial.notes} /></label>
  </>}</FormShell>;
}

export function PolicyForm({ initial, save, close }: { initial?: Policy; save: (data: PolicyInput) => Promise<void>; close: () => void }) {
  const base = initial?.profile || emptyProfile;
  const [line, setLine] = useState(base.line);
  const [product, setProduct] = useState(base.product);
  const options = policyProducts(line);
  return <FormShell save={data => save({ title: str(data, "title"), effectiveDate: str(data, "effectiveDate"), expirationDate: str(data, "expirationDate"), profile: { ...base, line, product, state: str(data, "state"), premium: str(data, "premium"), fees: str(data, "fees"), months: str(data, "months"), notes: str(data, "notes") } })} close={close} label="Save policy or renewal">{() => <>
    <label className="field">Policy or renewal name<input autoFocus required name="title" placeholder="Homeowners renewal 2027" maxLength={100} defaultValue={initial?.title} /></label>
    <div className="form-row"><label className="field">Line of business<select value={line} onChange={event => { const next = event.target.value === "commercial" ? "commercial" : "personal"; setLine(next); setProduct(next === "commercial" ? "General liability" : "Homeowners"); }}><option value="personal">Personal lines</option><option value="commercial">Commercial lines</option></select></label><label className="field">Coverage type<select value={product} onChange={event => setProduct(event.target.value as Product)}>{options.map(item => <option key={item}>{item}</option>)}</select></label></div>
    <div className="form-row"><label className="field">Effective date<input type="date" name="effectiveDate" defaultValue={initial?.effectiveDate} /></label><label className="field">Expiration date<input type="date" name="expirationDate" defaultValue={initial?.expirationDate} /></label></div>
    <div className="form-row"><label className="field">Risk state<input required name="state" maxLength={2} pattern="[A-Za-z]{2}" defaultValue={base.state} /></label><label className="field">Term in months<input required name="months" type="number" min={1} max={36} step={1} defaultValue={base.months} /></label></div>
    <div className="form-row"><label className="field">Current term premium ($)<input name="premium" type="number" min={0} step="0.01" defaultValue={base.premium} /></label><label className="field">Term fees and taxes ($)<input required name="fees" type="number" min={0} step="0.01" defaultValue={base.fees} /></label></div>
    <label className="field">Coverage limits, deductibles, and requirements<textarea name="notes" rows={4} maxLength={999} defaultValue={base.notes} /></label>
  </>}</FormShell>;
}

export function QuoteForm({ initial, source, files, save, close }: { initial?: SavedQuote; source?: ClientFile; files: ClientFile[]; save: (data: Omit<SavedQuote, "id">) => Promise<void>; close: () => void }) {
  const [fileId, setFileId] = useState(initial?.fileId || source?.id || "");
  const [carrier, setCarrier] = useState(initial?.carrier || source?.fields.find(field => field.label === "Carrier")?.value || "");
  const [premium, setPremium] = useState(initial?.premium.toString() || source?.fields.find(field => field.label === "Term premium")?.value.replace(/[^0-9.]/g, "") || "");
  const file = files.find(item => item.id === fileId);
  return <FormShell save={data => save({ fileId: fileId || null, carrier, premium: Number(premium), months: Number(str(data, "months")), fees: Number(str(data, "fees")), deductible: str(data, "deductible"), comparable: data.has("comparable") })} close={close} label="Save quote">{() => <>
    <label className="field">Original quote file<select value={fileId} onChange={event => setFileId(event.target.value)}><option value="">No linked file</option>{files.filter(item => item.kind === "Quote").map(item => <option value={item.id} key={item.id}>{item.name}</option>)}</select></label>
    {file && <div className="client-inline-info"><strong>Extracted details to verify</strong>{file.fields.filter(field => ["Carrier", "Term premium", "Policy period", "Deductible"].includes(field.label)).map((field, i) => <p key={i}>{field.label} · {field.value} ({file.name}, p. {field.page})</p>)}<p>Verify the actual term, fees, and coverage against the original.</p></div>}
    <label className="field">Carrier<input autoFocus required name="carrier" maxLength={100} value={carrier} onChange={event => setCarrier(event.target.value)} /></label>
    <div className="form-row"><label className="field">Quote term premium ($)<input required type="number" min="0.01" step="0.01" value={premium} onChange={event => setPremium(event.target.value)} /></label><label className="field">Term in months<input required name="months" type="number" min={1} max={36} step={1} defaultValue={initial?.months} /></label></div>
    <label className="field">Term fees and taxes ($)<input required name="fees" type="number" min={0} step="0.01" defaultValue={initial?.fees} /></label>
    <label className="field">Deductibles and coverage differences<textarea name="deductible" rows={3} maxLength={800} defaultValue={initial?.deductible} /></label>
    <label className="checkbox-label"><input name="comparable" type="checkbox" />I reviewed the terms against the selected current policy and confirm this quote is comparable.</label>
  </>}</FormShell>;
}
