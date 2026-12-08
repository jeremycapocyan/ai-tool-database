import { statusResponse } from "@/lib/server";
export const dynamic = "force-dynamic";
export function GET() { return statusResponse({ apiKey: process.env.OPENAI_API_KEY, password: process.env.APP_ACCESS_PASSWORD }); }
