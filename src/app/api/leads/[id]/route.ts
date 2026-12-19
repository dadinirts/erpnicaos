import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { parseJsonBody } from "@/lib/http";
import { leadUpdateSchema } from "@/lib/validation";

export const runtime = "nodejs";

function parseId(raw: string): number | null {
  const num = Number(raw);
  return Number.isInteger(num) && num > 0 ? num : null;
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const denied = requireAdmin(request);
  if (denied) return denied;

  const { id: rawId } = await context.params;
  const id = parseId(rawId);
  if (!id) {
    return NextResponse.json({ error: "ID inválido" }, { status: 400 });
  }

  const body = await parseJsonBody(request);
  if (!body.ok) return body.response;

  const parsed = leadUpdateSchema.safeParse(body.data);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Datos inválidos", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  try {
    const db = getDb();
    const existing = db
      .prepare("SELECT * FROM leads WHERE id = ?")
      .get(id) as Record<string, unknown> | undefined;

    if (!existing) {
      return NextResponse.json({ error: "Lead no encontrado" }, { status: 404 });
    }

    const data = parsed.data;
    const now = new Date().toISOString();

    db.prepare(`
      UPDATE leads SET
        name = ?,
        company = ?,
        phone = ?,
        email = ?,
        city = ?,
        stage = ?,
        notes = ?,
        updated_at = ?
      WHERE id = ?
    `).run(
      data.name ?? String(existing.name),
      data.company ?? String(existing.company ?? ""),
      data.phone ?? String(existing.phone),
      data.email ?? String(existing.email ?? ""),
      data.city ?? String(existing.city ?? ""),
      data.stage ?? String(existing.stage),
      data.notes ?? String(existing.notes ?? ""),
      now,
      id
    );

    const updated = db
      .prepare("SELECT * FROM leads WHERE id = ?")
      .get(id) as Record<string, unknown>;

    return NextResponse.json(updated);
  } catch (error) {
    console.error("PATCH /api/leads/[id] error:", error);
    return NextResponse.json(
      { error: "No se pudo actualizar el lead." },
      { status: 500 }
    );
  }
}
