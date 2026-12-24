import { NextRequest, NextResponse } from "next/server";

const allowedMethods = new Set(["GET", "POST", "PUT", "PATCH", "DELETE"]);
const allowedRoutes = [/^profile$/, /^consents\/terms$/, /^recipes$/, /^recipes\/[0-9a-f-]{36}$/, /^recipes\/[0-9a-f-]{36}\/favorite$/, /^preferences$/, /^subscription$/, /^billing\/(checkout|portal|cancel)$/, /^ai\/(recipes\/(extract|photo)|credits)$/, /^mail\/(verification|preferences|security-event)$/, /^account$/];

let pendingPhotoUploads = 0;

async function readBody(request: NextRequest, limit: number) {
  const length = request.headers.get("content-length");
  if (length && Number(length) > limit) {
    return NextResponse.json({ detail: "Anfrage ist zu groß" }, { status: 413 });
  }
  if (!request.body) return undefined;
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    void reader.cancel().catch(() => {});
  }, 12_000);
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (timedOut) return NextResponse.json({ detail: "Anfrage hat zu lange gedauert" }, { status: 408 });
      if (done) return Buffer.concat(chunks, size);
      size += value.byteLength;
      if (size > limit) {
        void reader.cancel().catch(() => {});
        return NextResponse.json({ detail: "Anfrage ist zu groß" }, { status: 413 });
      }
      chunks.push(value);
    }
  } catch {
    return NextResponse.json({ detail: "Anfrage konnte nicht gelesen werden" }, { status: 400 });
  } finally {
    clearTimeout(timer);
    reader.releaseLock();
  }
}

async function proxy(request: NextRequest, context: { params: Promise<{ path: string[] }> }) {
  const { path } = await context.params;
  if (!allowedMethods.has(request.method) || path.length < 1 || path[0] !== "v1") {
    return NextResponse.json({ detail: "Nicht gefunden" }, { status: 404 });
  }
  const apiPath = path.slice(1).join("/");
  const webhook = apiPath === "webhooks/notifications";
  const notificationMethod = webhook ? "POST" : apiPath === "notifications" ? "GET" : null;
  if (notificationMethod && request.method !== notificationMethod) {
    return NextResponse.json({ detail: "Methode nicht erlaubt" }, { status: 405, headers: { Allow: notificationMethod } });
  }
  if (!notificationMethod && !allowedRoutes.some((pattern) => pattern.test(apiPath)) && !/^pilot\/(session|code|verify)$/.test(apiPath)) {
    return NextResponse.json({ detail: "Nicht gefunden" }, { status: 404 });
  }
  const authorization = request.headers.get("authorization");
  if (!authorization?.startsWith("Bearer ")) {
    return NextResponse.json({ detail: "Anmeldung erforderlich" }, { status: 401 });
  }
  const baseUrl = process.env.KITCHENMUM_API_URL;
  if (!baseUrl) return NextResponse.json({ detail: "API ist nicht konfiguriert" }, { status: 503 });
  const photo = apiPath === "ai/recipes/photo";
  const contentType = request.headers.get("content-type");
  if (webhook && contentType?.split(";")[0].trim().toLowerCase() !== "application/json") {
    return NextResponse.json({ detail: "JSON erforderlich" }, { status: 415 });
  }
  if (photo && request.method !== "POST") {
    return NextResponse.json({ detail: "Methode nicht erlaubt" }, { status: 405, headers: { Allow: "POST" } });
  }
  if (photo && (!contentType || !["image/jpeg", "image/png", "image/webp"].includes(contentType.toLowerCase())
      || (request.headers.get("content-encoding") ?? "identity") !== "identity")) {
    return NextResponse.json({ detail: "Bitte wähle ein JPEG-, PNG- oder WebP-Bild" }, { status: 415 });
  }
  if (photo && pendingPhotoUploads >= 8) {
    return NextResponse.json({ detail: "Der Fotoimport ist ausgelastet. Bitte versuche es gleich erneut" }, { status: 429 });
  }
  const pilotCookie = "__Host-kitchenmum-pilot";
  const pilotSession = request.cookies.get(pilotCookie)?.value;
  const timeout = apiPath === "ai/recipes/extract" ? 85_000 : photo ? 75_000
    : apiPath === "pilot/code" || apiPath === "mail/verification" ? 25_000
    : 15_000;
  if (photo) pendingPhotoUploads++;
  try {
    const body = request.method === "GET" ? undefined : await readBody(request, webhook ? 32 * 1024 : photo ? 4 * 1024 * 1024 : 1_000_000);
    if (body instanceof NextResponse) return body;
    const url = new URL(`${baseUrl.replace(/\/$/, "")}/api/v1/${apiPath}`);
    const language = request.nextUrl.searchParams.get("language");
    if (photo && language) url.searchParams.set("language", language);
    const upstream = await fetch(url, {
      method: request.method,
      headers: {
        Authorization: authorization,
        ...(!webhook && pilotSession && /^[A-Za-z0-9_-]{43}$/.test(pilotSession)
          ? { Cookie: `${pilotCookie}=${pilotSession}` }
          : {}),
        ...(contentType ? { "Content-Type": contentType } : {}),
      },
      body,
      cache: "no-store",
      signal: AbortSignal.timeout(timeout),
    });
    const responseType = upstream.headers.get("content-type") || "application/json";
    const response = new NextResponse(upstream.status === 204 ? null : await upstream.text(), {
      status: upstream.status,
      headers: { "Content-Type": responseType, "Cache-Control": "no-store" },
    });
    const setCookie = upstream.headers.get("set-cookie");
    if (setCookie && (apiPath === "pilot/verify" || apiPath === "pilot/session")) {
      response.headers.set("Set-Cookie", setCookie);
    }
    return response;
  } catch {
    return NextResponse.json({ detail: "KitchenMum-API ist nicht erreichbar" }, { status: 502 });
  } finally {
    if (photo) pendingPhotoUploads--;
  }
}

export const GET = proxy;
export const POST = proxy;
export const PUT = proxy;
export const PATCH = proxy;
export const DELETE = proxy;
