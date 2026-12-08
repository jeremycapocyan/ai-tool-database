import { json, privateHeaders, statement, WorkspaceError, type Database, type Staff, type WorkspaceEnv } from "./workspace-platform";

const workosOrigin = "https://api.workos.com";
const lifetime = 8 * 60 * 60;
const tokenPattern = /^[A-Za-z0-9_-]{43}$/;
const membershipPattern = /^om_[A-Za-z0-9]+$/;
type Membership = { id: string; status: string; user_id: string; organization_id: string };
type Session = { token_hash: string; user_id: string; membership_id: string; staff_email: string; expires_at: number };
export type StaffAuth = { requireStaff(request: Request): Promise<Staff>; handle(request: Request, action: string): Promise<Response>; local?: boolean };

function base64url(bytes: Uint8Array) {
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
function token() { return base64url(crypto.getRandomValues(new Uint8Array(32))); }
async function digest(value: string) { return base64url(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value)))); }
function cookie(request: Request, name: string) {
  return request.headers.get("Cookie")?.split(";").map(value => value.trim()).find(value => value.startsWith(`${name}=`))?.slice(name.length + 1);
}
function setCookie(name: string, value: string, age: number) {
  return `${name}=${value}; Path=/; Max-Age=${age}; HttpOnly; Secure; SameSite=Lax`;
}
function redirect(url: string, cookies: string[] = []) {
  const headers = new Headers({ ...privateHeaders, Location: url });
  for (const entry of cookies) headers.append("Set-Cookie", entry);
  return new Response(null, { status: 303, headers });
}

export function workosAuth(db: Database, env: WorkspaceEnv): StaffAuth {
  const sessionCookie = "__Host-centex-session";
  const flowCookie = "__Host-centex-auth-flow";
  const origin = env.SITE_ORIGIN;
  const org = env.WORKOS_ORGANIZATION_ID;
  const clientId = env.WORKOS_CLIENT_ID;
  const apiKey = env.WORKOS_API_KEY;

  async function provider(path: string, body?: object) {
    return fetch(`${workosOrigin}${path}`, {
      method: body ? "POST" : "GET",
      headers: { Authorization: `Bearer ${apiKey}`, ...(body ? { "Content-Type": "application/json" } : {}) },
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(7000),
    });
  }
  function configured() {
    let validOrigin = false;
    try { validOrigin = !!origin && new URL(origin).origin === origin && origin.startsWith("https://"); } catch { /* Missing or malformed configuration. */ }
    if (!validOrigin || !org?.startsWith("org_") || !clientId?.startsWith("client_") || !apiKey) throw new WorkspaceError(503, "Centex staff sign-in has not been configured.");
  }
  async function activeMembership(session: Session) {
    if (!membershipPattern.test(session.membership_id)) return false;
    try {
      const response = await provider(`/user_management/organization_memberships/${session.membership_id}`);
      if (response.status === 404) return false;
      if (!response.ok) throw new Error();
      const membership: Membership = await response.json();
      return membership.id === session.membership_id && membership.user_id === session.user_id && membership.organization_id === org && membership.status === "active";
    } catch { throw new WorkspaceError(503, "Staff membership could not be verified. Try again shortly."); }
  }
  async function sessionHash(request: Request) {
    const value = cookie(request, sessionCookie);
    return value && tokenPattern.test(value) ? digest(value) : null;
  }
  return {
    async requireStaff(request) {
      configured();
      const hash = await sessionHash(request);
      if (!hash) throw new WorkspaceError(401, "Sign in with your Centex staff account.");
      const session = await statement(db, "SELECT * FROM staff_sessions WHERE token_hash = ? AND expires_at > ?", hash, Date.now()).first<Session>();
      if (!session) throw new WorkspaceError(401, "Your staff session expired. Sign in again.");
      if (!await activeMembership(session)) {
        await statement(db, "DELETE FROM staff_sessions WHERE user_id = ?", session.user_id).run();
        throw new WorkspaceError(403, "Your Centex staff account does not have access.");
      }
      return { id: session.user_id, email: session.staff_email };
    },
    async handle(request, action) {
      configured();
      const url = new URL(request.url);
      if (action === "login" && request.method === "GET") {
        const state = token();
        const verifier = token();
        const signIn = new URL(`${workosOrigin}/user_management/authorize`);
        const parameters = new URLSearchParams({ client_id: clientId!, provider: "authkit", organization_id: org!, redirect_uri: `${origin}/api/auth/callback`, response_type: "code", state, code_challenge: await digest(verifier), code_challenge_method: "S256" });
        const invite = url.searchParams.get("invitation_token");
        if (invite && /^[a-zA-Z0-9_-]{1,500}$/.test(invite)) parameters.set("invitation_token", invite);
        signIn.search = parameters.toString();
        return redirect(signIn.toString(), [setCookie(flowCookie, `${state}.${verifier}`, 600)]);
      }
      if (action === "callback" && request.method === "GET") {
        const clear = setCookie(flowCookie, "", 0);
        const [state, verifier] = cookie(request, flowCookie)?.split(".") || [];
        const code = url.searchParams.get("code");
        if (!state || !verifier || !tokenPattern.test(state) || !tokenPattern.test(verifier) || state !== url.searchParams.get("state") || !code || code.length > 2048) return redirect("/?sign-in=failed", [clear]);
        try {
          const exchange = await provider("/user_management/authenticate", { client_id: clientId, client_secret: apiKey, grant_type: "authorization_code", code, code_verifier: verifier });
          if (!exchange.ok) return redirect("/?sign-in=failed", [clear]);
          const { user, organization_id: membershipOrg } = await exchange.json() as { user?: { id: string; email: string; email_verified: boolean }; organization_id?: string };
          if (!user?.email_verified || !user.id || !user.email || (membershipOrg && membershipOrg !== org)) return redirect("/?sign-in=denied", [clear]);
          const query = new URLSearchParams({ organization_id: org!, user_id: user.id });
          const response = await provider(`/user_management/organization_memberships?${query}`);
          if (!response.ok) return redirect("/?sign-in=failed", [clear]);
          const { data } = await response.json() as { data: Membership[] };
          const membership = data.find(m => membershipPattern.test(m.id) && m.organization_id === org && m.user_id === user.id && m.status === "active");
          if (!membership) return redirect("/?sign-in=denied", [clear]);
          const session = token();
          const priorHash = await sessionHash(request);
          const commands = [
            statement(db, "DELETE FROM staff_sessions WHERE expires_at <= ? OR token_hash = ?", Date.now(), priorHash),
            statement(db, "INSERT INTO staff_sessions VALUES (?, ?, ?, ?, ?)", await digest(session), user.id, membership.id, user.email, Date.now() + lifetime * 1000),
          ];
          await db.batch(commands);
          return redirect("/", [clear, setCookie(sessionCookie, session, lifetime)]);
        } catch { return redirect("/?sign-in=failed", [clear]); }
      }
      if (action === "logout" && request.method === "POST") {
        const hash = await sessionHash(request);
        if (hash) await statement(db, "DELETE FROM staff_sessions WHERE token_hash = ?", hash).run();
        return json({ ok: true }, 200, { "Set-Cookie": setCookie(sessionCookie, "", 0) });
      }
      throw new WorkspaceError(404, "Unknown sign-in action.");
    },
  };
}
