import assetsJson from "../.site-artifacts/assets.json";
import { chatResponse, statusResponse, type ServerConfig } from "../lib/server";
const assets = assetsJson as Record<string, { body: string; type: string }>;
type Env = { OPENAI_API_KEY?: string; OPENAI_MODEL?: string; APP_ACCESS_PASSWORD?: string };
export default {
  async fetch(request: Request, env: Env) {
    const url = new URL(request.url);
    const config: ServerConfig = { apiKey: env.OPENAI_API_KEY, model: env.OPENAI_MODEL, password: env.APP_ACCESS_PASSWORD, sitesPrivate: true };
    if (url.pathname === "/api/status" && request.method === "GET") return statusResponse(config);
    if (url.pathname === "/api/chat" && request.method === "POST") return chatResponse(request, config);
    if (!["GET", "HEAD"].includes(request.method)) return new Response("Method not allowed", { status: 405, headers: { Allow: "GET, HEAD" } });
    const pathname = url.pathname === "/" ? "/index.html" : url.pathname;
    const asset = assets[pathname] || assets[pathname + ".html"];
    if (!asset) return new Response("Not found", { status: 404 });
    const bytes = Uint8Array.from(atob(asset.body), c => c.charCodeAt(0));
    return new Response(request.method === "HEAD" ? null : bytes, { headers: { "Content-Type": asset.type, "Cache-Control": pathname.startsWith("/_next/static/") ? "public, max-age=31536000, immutable" : "no-cache", "X-Content-Type-Options": "nosniff", "Referrer-Policy": "strict-origin-when-cross-origin" } });
  },
};
