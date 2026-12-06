import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import { rejectCrossOriginWrite } from "../origin-check";

export async function POST(request: NextRequest) {
  const originError = rejectCrossOriginWrite(request);
  if (originError) return originError;
  const cookieStore = await cookies();
  const token = cookieStore.get("surco_staff_token")?.value;
  const apiUrl = process.env.API_INTERNAL_URL;

  if (token && apiUrl) {
    try {
      await fetch(`${apiUrl}/api/staff/logout`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, Accept: "application/json" },
        cache: "no-store",
      });
    } catch {
      // The local cookie is still removed even if the API is offline.
    }
  }

  cookieStore.delete("surco_staff_token");
  return NextResponse.json({ message: "Sesión cerrada." });
}
