import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { isUniqueConstraintError, parseJsonBody } from "@/lib/http";
import { catalogItemUpdateSchema } from "@/lib/validation";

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

  const parsed = catalogItemUpdateSchema.safeParse(body.data);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Datos inválidos", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  try {
    const db = getDb();
    const existing = db
      .prepare("SELECT * FROM catalog_items WHERE id = ?")
      .get(id) as Record<string, unknown> | undefined;

    if (!existing) {
      return NextResponse.json(
        { error: "Producto/servicio no encontrado" },
        { status: 404 }
      );
    }

    const data = parsed.data;
    const now = new Date().toISOString();

    db.prepare(`
      UPDATE catalog_items SET
        sku = ?,
        name = ?,
        description = ?,
        type = ?,
        category = ?,
        base_price = ?,
        base_currency = ?,
        taxable = ?,
        active = ?,
        image_url = ?,
        updated_at = ?
      WHERE id = ?
    `).run(
      data.sku !== undefined
        ? data.sku || null
        : existing.sku
          ? String(existing.sku)
          : null,
      data.name ?? String(existing.name),
      data.description ?? String(existing.description ?? ""),
      data.type ?? String(existing.type),
      data.category ?? String(existing.category ?? "General"),
      data.base_price ?? Number(existing.base_price),
      data.base_currency ?? String(existing.base_currency),
      data.taxable !== undefined
        ? data.taxable
          ? 1
          : 0
        : Number(existing.taxable),
      data.active !== undefined
        ? data.active
          ? 1
          : 0
        : Number(existing.active),
      data.image_url ?? String(existing.image_url ?? ""),
      now,
      id
    );

    const updated = db
      .prepare("SELECT * FROM catalog_items WHERE id = ?")
      .get(id) as Record<string, unknown>;

    return NextResponse.json({
      id: Number(updated.id),
      sku: updated.sku ? String(updated.sku) : null,
      name: String(updated.name),
      description: String(updated.description ?? ""),
      type: String(updated.type),
      category: String(updated.category ?? "General"),
      base_price: Number(updated.base_price),
      base_currency: String(updated.base_currency),
      taxable: Boolean(updated.taxable),
      active: Boolean(updated.active),
      image_url: String(updated.image_url ?? ""),
      created_at: String(updated.created_at),
      updated_at: String(updated.updated_at),
    });
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      return NextResponse.json(
        { error: "Ya existe un producto/servicio con ese SKU." },
        { status: 409 }
      );
    }
    console.error("PATCH /api/catalog/[id] error:", error);
    return NextResponse.json(
      { error: "No se pudo actualizar el producto/servicio." },
      { status: 500 }
    );
  }
}

export async function DELETE(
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

  try {
    const db = getDb();
    const res = db.prepare("DELETE FROM catalog_items WHERE id = ?").run(id);
    if (res.changes === 0) {
      return NextResponse.json(
        { error: "Producto/servicio no encontrado" },
        { status: 404 }
      );
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("DELETE /api/catalog/[id] error:", error);
    return NextResponse.json(
      { error: "No se pudo eliminar el producto/servicio." },
      { status: 500 }
    );
  }
}
