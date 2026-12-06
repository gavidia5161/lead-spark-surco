import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import { rejectCrossOriginWrite } from "../origin-check";

type RouteContext = { params: Promise<{ path: string[] }> };

async function proxy(request: NextRequest, context: RouteContext) {
  if (!(["GET", "HEAD"].includes(request.method))) {
    const originError = rejectCrossOriginWrite(request);
    if (originError) return originError;
  }
  const cookieStore = await cookies();
  const token = cookieStore.get("surco_staff_token")?.value;
  if (!token) return NextResponse.json({ message: "Iniciá sesión para continuar." }, { status: 401 });

  const { path } = await context.params;
  const route = path.join("/");
  if (!/^(me|orders(?:\/\d+(?:\/status)?)?|products(?:\/\d+)?)$/.test(route)) {
    return NextResponse.json({ message: "Ruta no disponible." }, { status: 404 });
  }

  const apiUrl = process.env.API_INTERNAL_URL;
  if (!apiUrl) return NextResponse.json({ message: "Falta configurar el servicio de pedidos." }, { status: 503 });

  try {
    const target = new URL(`/api/staff/${route}${new URL(request.url).search}`, apiUrl);
    const headers = new Headers({ Authorization: `Bearer ${token}`, Accept: "application/json" });
    const contentType = request.headers.get("content-type");
    if (contentType) headers.set("Content-Type", contentType);
    const response = await fetch(target, {
      method: request.method,
      headers,
      body: ["GET", "HEAD"].includes(request.method) ? undefined : await request.text(),
      cache: "no-store",
    });
    const body = await response.text();
    return new NextResponse(body, {
      status: response.status,
      headers: { "Content-Type": response.headers.get("content-type") ?? "application/json" },
    });
  } catch {
    return NextResponse.json({ message: "No pudimos conectar con el servicio. Intentá de nuevo." }, { status: 502 });
  }
}

export const GET = proxy;
export const POST = proxy;
export const PUT = proxy;
export const PATCH = proxy;
export const DELETE = proxy;
