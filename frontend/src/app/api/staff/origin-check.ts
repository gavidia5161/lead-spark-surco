import { NextRequest, NextResponse } from "next/server";

export function rejectCrossOriginWrite(request: NextRequest) {
  const origin = request.headers.get("origin");
  if (origin && origin !== new URL(request.url).origin) {
    return NextResponse.json({ message: "Solicitud rechazada." }, { status: 403 });
  }

  const fetchSite = request.headers.get("sec-fetch-site");
  if (!origin && fetchSite && fetchSite !== "same-origin" && fetchSite !== "none") {
    return NextResponse.json({ message: "Solicitud rechazada." }, { status: 403 });
  }

  return null;
}
