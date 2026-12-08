import { chatResponse } from "@/lib/server";
export const runtime = "nodejs";
export async function POST(request: Request) {
  return chatResponse(request, { apiKey: process.env.OPENAI_API_KEY, model: process.env.OPENAI_MODEL, password: process.env.APP_ACCESS_PASSWORD });
}
