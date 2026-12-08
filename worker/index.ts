import assetsJson from "../.site-artifacts/assets.json";
import { workspaceApi } from "../lib/workspace-api";
import type { WorkspaceEnv } from "../lib/workspace-platform";
const assets = assetsJson as Record<string, { body: string; type: string }>;
export default {
  async fetch(request: Request, env: WorkspaceEnv) {
    const url = new URL(request.url);
    if (url.pathname.startsWith("/api/")) return workspaceApi(request, env);
    if (!["GET", "HEAD"].includes(request.method)) return new Response("Method not allowed", { status: 405, headers: { Allow: "GET, HEAD" } });
    const pathname = url.pathname === "/" ? "/index.html" : url.pathname;
    const asset = assets[pathname] || assets[pathname + ".html"];
    if (!asset) return new Response("Not found", { status: 404 });
    const bytes = Uint8Array.from(atob(asset.body), c => c.charCodeAt(0));
    return new Response(request.method === "HEAD" ? null : bytes, { headers: { "Content-Type": asset.type, "Cache-Control": pathname.startsWith("/_next/static/") ? "public, max-age=31536000, immutable" : "no-cache", "X-Content-Type-Options": "nosniff", "Referrer-Policy": "strict-origin-when-cross-origin" } });
  },
};
