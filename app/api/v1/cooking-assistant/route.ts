import { NextRequest, NextResponse } from "next/server";
import { languageCookie, languageOf } from "@/lib/i18n";

const maxBytes = 960_000;

function error(status: number) {
  return NextResponse.json({ detail: "Kochhilfe konnte nicht antworten" }, { status });
}

export async function POST(request: NextRequest) {
  const authorization = request.headers.get("authorization");
  if (!authorization?.startsWith("Bearer ")) return error(401);
  if (request.headers.get("sec-fetch-site") === "cross-site") return error(403);
  if (request.headers.get("content-type")?.split(";")[0].trim() !== "application/json") return error(415);
  if (Number(request.headers.get("content-length")) > maxBytes) return error(413);
  const api = process.env.KITCHENMUM_API_URL?.replace(/\/$/, "");
  if (!api || !request.body) return error(api ? 400 : 503);

  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  const deadline = setTimeout(() => { void reader.cancel().catch(() => {}); }, 10_000);
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > maxBytes) {
        void reader.cancel().catch(() => {});
        return error(413);
      }
      chunks.push(value);
    }
  } catch {
    return error(400);
  } finally {
    clearTimeout(deadline);
    reader.releaseLock();
  }

  let payload: unknown;
  try {
    payload = JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    return error(400);
  }
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) return error(400);

  const pilot = request.cookies.get("__Host-kitchenmum-pilot")?.value;
  try {
    const upstream = await fetch(`${api}/api/v1/ai/cooking-assistant`, {
      method: "POST",
      headers: {
        Authorization: authorization,
        "Content-Type": "application/json",
        ...(pilot && /^[A-Za-z0-9_-]{43}$/.test(pilot) ? { Cookie: `__Host-kitchenmum-pilot=${pilot}` } : {}),
      },
      body: JSON.stringify({ ...payload, locale: languageOf(request.cookies.get(languageCookie)?.value) }),
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.any([request.signal, AbortSignal.timeout(72_000)]),
    });
    const result = await upstream.text();
    return new NextResponse(result, {
      status: upstream.status,
      headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
    });
  } catch {
    return error(502);
  }
}
