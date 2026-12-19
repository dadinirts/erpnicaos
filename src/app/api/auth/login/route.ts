import { NextResponse } from "next/server";
import {
  ADMIN_COOKIE_NAME,
  createSessionCookieValue,
  isAdminPasswordValid,
} from "@/lib/auth";
import { parseJsonBody } from "@/lib/http";
import { z } from "zod";

export const runtime = "nodejs";

const loginSchema = z.object({
  token: z.string().min(1),
});

export async function POST(request: Request) {
  const body = await parseJsonBody(request);
  if (!body.ok) return body.response;

  const parsed = loginSchema.safeParse(body.data);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Debe proporcionar el token administrativo." },
      { status: 400 }
    );
  }

  if (!isAdminPasswordValid(parsed.data.token)) {
    return NextResponse.json(
      { error: "Credenciales inválidas o ADMIN_TOKEN no configurado." },
      { status: 401 }
    );
  }

  const cookieValue = createSessionCookieValue();
  if (!cookieValue) {
    return NextResponse.json(
      { error: "No se pudo inicializar la sesión administrativa." },
      { status: 500 }
    );
  }

  const response = NextResponse.json({ ok: true });
  response.cookies.set({
    name: ADMIN_COOKIE_NAME,
    value: cookieValue,
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });
  return response;
}
