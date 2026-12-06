import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import { rejectCrossOriginWrite } from "../origin-check";

const cookieName = "surco_staff_token";

export async function POST(request: NextRequest) {
  const originError = rejectCrossOriginWrite(request);
  if (originError) return originError;
  const apiUrl = process.env.API_INTERNAL_URL;
  if (!apiUrl) return NextResponse.json({ message: "Falta configurar el servicio de pedidos." }, { status: 503 });

  try {
    const response = await fetch(`${apiUrl}/api/staff/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: await request.text(),
      cache: "no-store",
    });
    const result = await response.json();
    if (!response.ok) return NextResponse.json(result, { status: response.status });

    const cookieStore = await cookies();
    cookieStore.set(cookieName, result.token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 4,
    });

    return NextResponse.json({ user: result.user });
  } catch {
    return NextResponse.json({ message: "No pudimos conectar con el servicio. Intentá de nuevo." }, { status: 502 });
  }
}
