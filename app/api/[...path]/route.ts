import { localWorkspace } from "@/lib/local-workspace";
import { workspaceApi } from "@/lib/workspace-api";
import { json } from "@/lib/workspace-platform";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function handle(request: Request) {
  if (process.env.CENTEX_LOCAL_PREVIEW !== "1") return json({ error: "From the project folder, run node scripts/run-local.mjs dev and reload this page." }, 503);
  const url = new URL(request.url);
  const host = request.headers.get("host") || url.host;
  // The local launcher binds to loopback. Reject alternate hosts and requests from other browser origins.
  if (!/^(?:localhost|127\.0\.0\.1|\[::1\])(?::\d{1,5})?$/.test(host) || !["localhost", "127.0.0.1", "[::1]"].includes(url.hostname)) return json({ error: "The local workspace is available only on this computer." }, 403);
  const origin = `http://${host}`;
  const browserOrigin = request.headers.get("Origin");
  const fetchSite = request.headers.get("Sec-Fetch-Site");
  if ((browserOrigin && browserOrigin !== origin) || (fetchSite && fetchSite !== "same-origin" && fetchSite !== "none")) return json({ error: "Open the database directly at its local address." }, 403);
  const { env, auth } = localWorkspace();
  return workspaceApi(request, { ...env, SITE_ORIGIN: origin }, auth);
}

export const GET = handle;
export const POST = handle;
export const PATCH = handle;
