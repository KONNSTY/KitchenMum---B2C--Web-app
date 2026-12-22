import { NextRequest, NextResponse } from "next/server";
import { BodyReadError, readBoundedBody } from "@/lib/server/request-body";

export async function POST(request: NextRequest) {
  const base = process.env.KITCHENMUM_API_URL;
  if (!base) return new NextResponse(null, { status: 503 });
  if (request.headers.get("sec-fetch-site") === "cross-site" ||
      request.headers.get("content-type")?.split(";")[0] !== "application/json") {
    return new NextResponse(null, { status: 403 });
  }
  const length = Number(request.headers.get("content-length"));
  if (!length || length > 8192) return new NextResponse(null, { status: 413 });
  try {
    const response = await fetch(`${base.replace(/\/$/, "")}/api/v1/contract-notices`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: await readBoundedBody(request, 8192),
      cache: "no-store",
      signal: AbortSignal.timeout(15_000),
    });
    if (response.status !== 201) return new NextResponse(null, { status: response.ok ? 502 : response.status });
    const { receipt } = await response.json();
    if (typeof receipt !== "string") throw new Error("Missing receipt");
    return NextResponse.json({ receipt }, { status: 201, headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof BodyReadError) return new NextResponse(null, { status: error.status });
    return new NextResponse(null, { status: 502 });
  }
}
