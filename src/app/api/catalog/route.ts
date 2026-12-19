import { NextResponse } from "next/server";
import { isAuthenticatedRequest, requireAdmin } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { isUniqueConstraintError, parseJsonBody } from "@/lib/http";
import { catalogItemCreateSchema } from "@/lib/validation";

export const runtime = "nodejs";

function mapCatalogRow(row: Record<string, unknown>) {
  return {
    id: Number(row.id),
    sku: row.sku ? String(row.sku) : null,
    name: String(row.name),
    description: String(row.description ?? ""),
    type: String(row.type),
    category: String(row.category ?? "General"),
    base_price: Number(row.base_price),
    base_currency: String(row.base_currency),
    taxable: Boolean(row.taxable),
    active: Boolean(row.active),
    image_url: String(row.image_url ?? ""),
    created_at: String(row.created_at),
    updated_at: String(row.updated_at),
  };
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const isAdmin = isAuthenticatedRequest(request);
    const requestedAll = searchParams.get("active") === "false" || searchParams.get("all") === "true";
    const includeInactive = isAdmin && requestedAll;

    const db = getDb();
    const rows = includeInactive
      ? (db
          .prepare("SELECT * FROM catalog_items ORDER BY id DESC")
          .all() as Record<string, unknown>[])
      : (db
          .prepare(
            "SELECT * FROM catalog_items WHERE active = 1 ORDER BY id DESC"
          )
          .all() as Record<string, unknown>[]);

    return NextResponse.json(rows.map(mapCatalogRow));
  } catch (error) {
    console.error("GET /api/catalog error:", error);
    return NextResponse.json(
      { error: "No se pudo consultar el catálogo." },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  const denied = requireAdmin(request);
  if (denied) return denied;

  const body = await parseJsonBody(request);
  if (!body.ok) return body.response;

  const parsed = catalogItemCreateSchema.safeParse(body.data);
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
        INSERT INTO catalog_items (
          sku, name, description, type, category,
          base_price, base_currency, taxable, active, image_url,
          created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `)
      .run(
        data.sku || null,
        data.name,
        data.description,
        data.type,
        data.category,
        data.base_price,
        data.base_currency,
        data.taxable ? 1 : 0,
        data.active ? 1 : 0,
        data.image_url,
        now,
        now
      );

    const created = db
      .prepare("SELECT * FROM catalog_items WHERE id = ?")
      .get(Number(result.lastInsertRowid)) as Record<string, unknown>;

    return NextResponse.json(mapCatalogRow(created), { status: 201 });
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      return NextResponse.json(
        { error: "Ya existe un producto/servicio con ese SKU." },
        { status: 409 }
      );
    }
    console.error("POST /api/catalog error:", error);
    return NextResponse.json(
      { error: "No se pudo crear el producto/servicio." },
      { status: 500 }
    );
  }
}
