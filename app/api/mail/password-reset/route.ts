import { NextRequest, NextResponse } from "next/server";

export async function POST(request: NextRequest) {
  const baseUrl = process.env.KITCHENMUM_API_URL;
  if (!baseUrl) return NextResponse.json({ detail: "API ist nicht konfiguriert" }, { status: 503 });
  const body = await request.text();
  if (body.length > 2_000) return NextResponse.json({ detail: "Anfrage ist zu groß" }, { status: 413 });
  try {
    const response = await fetch(`${baseUrl.replace(/\/$/, "")}/api/v1/mail/password-reset`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body,
      cache: "no-store",
      signal: AbortSignal.timeout(25_000),
    });
    return new NextResponse(await response.text(), {
      status: response.status,
      headers: { "Content-Type": response.headers.get("content-type") || "application/json" },
    });
  } catch {
    return NextResponse.json({ detail: "KitchenMum-API ist nicht erreichbar" }, { status: 502 });
  }
}
