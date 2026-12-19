import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { parseJsonBody } from "@/lib/http";
import { leadCreateSchema } from "@/lib/validation";
import { dispatchN8nEvent } from "@/lib/integrations/n8n";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const denied = requireAdmin(request);
  if (denied) return denied;

  try {
    const db = getDb();
    const rows = db
      .prepare("SELECT * FROM leads ORDER BY id DESC")
      .all() as Record<string, unknown>[];
    return NextResponse.json(rows);
  } catch (error) {
    console.error("GET /api/leads error:", error);
    return NextResponse.json(
      { error: "No se pudieron consultar los leads." },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  const body = await parseJsonBody(request);
  if (!body.ok) return body.response;

  const parsed = leadCreateSchema.safeParse(body.data);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Datos inválidos", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  try {
    const data = parsed.data;
    const now = new Date().toISOString();
    const db = getDb();

    const result = db
      .prepare(`
        INSERT INTO leads (name, company, phone, email, city, source, stage, notes, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, 'nuevo', ?, ?, ?)
      `)
      .run(
        data.name,
        data.company,
        data.phone,
        data.email,
        data.city,
        data.source,
        data.notes,
        now,
        now
      );

    const created = db
      .prepare("SELECT * FROM leads WHERE id = ?")
      .get(Number(result.lastInsertRowid)) as Record<string, unknown>;

    // Bounded non-blocking await (5s AbortController timeout inside adapter)
    await dispatchN8nEvent("lead.created", { lead: created });

    return NextResponse.json(created, { status: 201 });
  } catch (error) {
    console.error("POST /api/leads error:", error);
    return NextResponse.json(
      { error: "No se pudo registrar el lead." },
      { status: 500 }
    );
  }
}
