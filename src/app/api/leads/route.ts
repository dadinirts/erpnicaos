import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { leadCreateSchema } from "@/lib/validation";
import { dispatchN8nEvent } from "@/lib/integrations/n8n";

export const runtime = "nodejs";

export async function GET() {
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
  try {
    const body = await request.json();
    const parsed = leadCreateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Datos inválidos", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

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

    // Non-blocking n8n hook (TBD contract in Semana 4)
    void dispatchN8nEvent("lead.created", { lead: created });

    return NextResponse.json(created, { status: 201 });
  } catch (error) {
    console.error("POST /api/leads error:", error);
    return NextResponse.json(
      { error: "No se pudo registrar el lead." },
      { status: 500 }
    );
  }
}
