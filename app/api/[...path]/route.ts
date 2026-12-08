import { localWorkspace } from "@/lib/local-workspace";
import { workspaceApi } from "@/lib/workspace-api";
import { json } from "@/lib/workspace-platform";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function handle(request: Request) {
  const localPreview = process.env.CENTEX_LOCAL_PREVIEW === "1" || process.env.NODE_ENV === "development" && process.env.CENTEX_DEMO === "1";
  if (!localPreview) return json({ error: "From the project folder, run node scripts/run-local.mjs dev and reload this page." }, 503);
  const url = new URL(request.url);
  const host = request.headers.get("host") || url.host;
  // The demo server binds to loopback. Use the browser Host only for these local URLs.
  if (!/^(?:localhost|127\.0\.0\.1|\[::1\])(?::\d{1,5})?$/.test(host) || !["localhost", "127.0.0.1", "[::1]"].includes(url.hostname)) return json({ error: "Demo mode is available only on loopback." }, 403);
  const { env, auth } = localWorkspace();
  return workspaceApi(request, { ...env, SITE_ORIGIN: `http://${host}` }, auth);
}

export const GET = handle;
export const POST = handle;
export const PATCH = handle;
