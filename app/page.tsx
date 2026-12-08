"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { Building2, ChevronRight, LockKeyhole, LogOut, Menu, Search, ShieldCheck, Users, X } from "lucide-react";
import { ClientDirectory, ClientProfile } from "@/components/client-directory";
import { api, errorText } from "@/components/client-forms";
import { carriers, DIRECTORY_SOURCE } from "@/lib/insurance";
import type { ClientDetail, WorkspaceSession } from "@/lib/workspace-types";

type View = "clients" | "carriers";
const navigation = [{ id: "clients", label: "Clients", icon: Users }, { id: "carriers", label: "Carrier partners", icon: Building2 }] as const;

export default function Home() {
  const [session, setSession] = useState<WorkspaceSession | null>(null);
  const [checking, setChecking] = useState(true);
  const [signInError, setSignInError] = useState("");
  const [demo, setDemo] = useState(false);
  const [signInAvailable, setSignInAvailable] = useState(false);
  const [loginHref, setLoginHref] = useState("/api/auth/login");
  useEffect(() => {
    const controller = new AbortController();
    const params = new URLSearchParams(window.location.search);
    const invitation = params.get("invitation_token");
    if (invitation) setLoginHref(`/api/auth/login?invitation_token=${encodeURIComponent(invitation)}`);
    async function check() {
      try {
        const response = await fetch("/api/session", { cache: "no-store", signal: controller.signal });
        const result = await response.json();
        setSignInAvailable(response.ok || response.status === 401 || response.status === 403);
        if (response.ok) { setSession(result as WorkspaceSession); return; }
        setDemo(result.demo === true);
        if (params.get("sign-in") === "denied") setSignInError("This account does not have active Centex staff access.");
        else if (params.get("sign-in") === "failed") setSignInError("Sign-in could not be completed. Please try again.");
        else if (response.status !== 401) setSignInError(result.error || "Staff sign-in is unavailable.");
      } catch { if (!controller.signal.aborted) setSignInError("Staff sign-in could not be checked. Refresh and try again."); }
      finally { if (!controller.signal.aborted) setChecking(false); }
    }
    void check();
    return () => controller.abort();
  }, []);
  if (checking || !session) return <main className="staff-login-page"><section className="panel staff-login"><div className="staff-login-brand"><Image src="/centex-logo.png" alt="Centex Insurance Solutions" width={166} height={106} priority /></div><div className="staff-login-body"><span className="client-record-icon"><LockKeyhole size={22} /></span><h1>{demo ? "Centex Client Database" : "Centex staff sign-in"}</h1>{!demo && <p>Sign in with your invited Centex account to manage client profiles, policies, quotes, and documents.</p>}{checking ? <p role="status">Checking staff access…</p> : <>{signInError && <p className="client-error" role="alert">{signInError}</p>}{signInAvailable && (demo ? <div className="demo-login"><p>Local demo · use fictional data only.</p><a className="button primary" href="/api/auth/login?staff=1">Sign in as Demo Staff 1</a><a className="button secondary" href="/api/auth/login?staff=2">Sign in as Demo Staff 2</a></div> : <a className="button primary full" href={loginHref}>Sign in with Centex</a>)}</>}</div></section></main>;
  return <Workspace session={session} signOut={() => { setSession(null); setDemo(session.demo); }} />;
}

function Workspace({ session, signOut }: { session: WorkspaceSession; signOut: () => void }) {
  const [view, setView] = useState<View>("clients");
  const [clientId, setClientId] = useState<string | null>(null);
  const [detail, setDetail] = useState<ClientDetail | null>(null);
  const [error, setError] = useState("");
  const [mobileNav, setMobileNav] = useState(false);
  const [loading, setLoading] = useState(false);
  const clientRef = useRef<string | null>(null);
  const navigationRequest = useRef<AbortController | null>(null);

  async function loadClient(id: string) {
    navigationRequest.current?.abort();
    const controller = new AbortController();
    navigationRequest.current = controller;
    clientRef.current = id;
    setClientId(id); setDetail(null); setView("clients"); setLoading(true); setError("");
    try { const result = await api<ClientDetail>(`/api/clients/${id}`, "GET", undefined, controller.signal); if (!controller.signal.aborted) setDetail(result); }
    catch (err) { if (!controller.signal.aborted) setError(errorText(err)); }
    finally { if (!controller.signal.aborted) setLoading(false); }
  }
  function directory() { navigationRequest.current?.abort(); clientRef.current = null; setClientId(null); setDetail(null); setLoading(false); setError(""); setView("clients"); }
  function navigate(next: View) { setMobileNav(false); if (next === "clients") directory(); else { setView(next); if (!clientId) setError(""); } }
  const reloadClient = async () => {
    const target = clientId;
    if (!target) return;
    const result = await api<ClientDetail>(`/api/clients/${target}`);
    if (target === clientRef.current) setDetail(result);
  };
  async function logout() {
    try { await api("/api/auth/logout", "POST"); navigationRequest.current?.abort(); signOut(); }
    catch (err) { setError(errorText(err)); }
  }

  return <div className="app-shell centex-client-app">
    {mobileNav && <button className="nav-scrim" onClick={() => setMobileNav(false)} aria-label="Dismiss navigation" />}
    <aside className={`sidebar ${mobileNav ? "mobile-open" : ""}`}>
      <button className="sidebar-close icon-button" aria-label="Close navigation" onClick={() => setMobileNav(false)}><X size={19} /></button>
      <button className="brand" onClick={() => navigate("clients")}><Image className="centex-logo" src="/centex-logo.png" alt="Centex Insurance Solutions" width={166} height={106} priority /><span className="brand-product">Client Database</span></button>
      <div className="workspace-label">CENTEX WORKSPACE</div>
      <nav aria-label="Main navigation">{navigation.map(({ id, label, icon: Icon }) => <button key={id} className={`nav-item ${view === id ? "active" : ""}`} aria-current={view === id ? "page" : undefined} onClick={() => navigate(id)}><Icon size={19} /><span>{label}</span></button>)}</nav>
      <div className="sidebar-bottom"><div className="workspace-user"><span className="avatar"><ShieldCheck size={17} /></span><span className="staff-email"><b>Centex staff</b><small>{session.email}</small></span></div><button className="help-link" onClick={() => void logout()}><LogOut size={17} />Sign out</button></div>
    </aside>
    <div className="main-shell"><header className="topbar"><div className="breadcrumbs"><button className="mobile-toggle icon-button" aria-label="Open navigation" aria-expanded={mobileNav} onClick={() => setMobileNav(true)}><Menu size={21} /></button><button className="mobile-brand" aria-label="Clients" onClick={() => navigate("clients")}><Image src="/centex-logo.png" alt="" width={83} height={53} /></button><span>Workspace</span><ChevronRight size={14} /><b>{navigation.find(item => item.id === view)?.label}</b></div><div className="topbar-right"><span className="client-chip">{session.demo ? "Demo workspace" : "Staff workspace"}</span></div></header>
      <main>
        {error && <div className="client-error" role="alert">{error}{clientId && !detail && <button className="text-button" onClick={() => void loadClient(clientId)}>Retry</button>}</div>}
        {loading && view !== "carriers" && <p className="client-empty" role="status">Opening client profile…</p>}
        {!loading && view === "clients" && (detail ? <ClientProfile key={detail.client.id} detail={detail} reload={reloadClient} back={directory} /> : !clientId && <ClientDirectory open={id => void loadClient(id)} />)}
        {view === "carriers" && <CarrierDirectory />}
        <footer className="workspace-footer"><span><ShieldCheck size={15} />Centex Insurance Solutions</span><a href="https://www.centexis.com" target="_blank" rel="noreferrer">Visit Centex</a></footer>
      </main>
    </div>
  </div>;
}

function CarrierDirectory() {
  const [query, setQuery] = useState("");
  const [line, setLine] = useState("all");
  const filtered = carriers.filter(item => item.name.toLowerCase().includes(query.trim().toLowerCase()) && (line === "all" || item.lines.some(value => value === line)));
  return <><div className="page-heading client-page-heading"><div><p className="eyebrow">CENTEX NETWORK</p><h1>Carrier partners</h1><p>Explore carrier options for personal and commercial coverage.</p></div><a className="button secondary" href={DIRECTORY_SOURCE} target="_blank" rel="noreferrer">View Centex directory</a></div><div className="client-toolbar carrier-toolbar"><label className="client-search"><Search size={18} /><input aria-label="Find a carrier" placeholder="Search carriers" value={query} onChange={event => setQuery(event.target.value)} /></label><label className="field carrier-filter">Line<select value={line} onChange={event => setLine(event.target.value)}><option value="all">All lines</option><option value="personal">Personal</option><option value="commercial">Commercial</option></select></label></div><div className="carrier-grid">{filtered.length ? filtered.map(carrier => <article className="carrier-card" key={carrier.name}><div className={`carrier-monogram ${carrier.color}`}>{carrier.initials}</div><h3>{carrier.name}</h3><p>{carrier.note}</p><a href={carrier.source} target="_blank" rel="noreferrer">Carrier details</a></article>) : <p>No matching carriers.</p>}</div></>;
}
