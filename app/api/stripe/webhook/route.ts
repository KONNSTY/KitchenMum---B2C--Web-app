import { NextRequest, NextResponse } from "next/server";
import { BodyReadError, readBoundedBody } from "@/lib/server/request-body";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  const contentLength = Number(request.headers.get("content-length") || "0");
  if (contentLength > 1_000_000) return NextResponse.json({ detail: "Webhook ist zu groß" }, { status: 413 });
  const signature = request.headers.get("stripe-signature");
  if (!signature) return NextResponse.json({ detail: "Webhook-Signatur fehlt" }, { status: 400 });
  const baseUrl = process.env.KITCHENMUM_API_URL;
  if (!baseUrl) return NextResponse.json({ detail: "API ist nicht konfiguriert" }, { status: 503 });
  try {
    // Forward the original bytes unchanged: Stripe verifies the raw signed body.
    const body = await readBoundedBody(request, 1_000_000);
    const response = await fetch(`${baseUrl.replace(/\/$/, "")}/api/v1/webhooks/stripe`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "Stripe-Signature": signature },
      body,
      cache: "no-store",
      signal: AbortSignal.timeout(15_000),
    });
    return new NextResponse(await response.text(), {
      status: response.status,
      headers: { "Content-Type": response.headers.get("content-type") || "application/json" },
    });
  } catch (error) {
    if (error instanceof BodyReadError) return NextResponse.json({ detail: error.message }, { status: error.status });
    return NextResponse.json({ detail: "KitchenMum-API ist nicht erreichbar" }, { status: 502 });
  }
}
