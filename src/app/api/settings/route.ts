import { NextResponse } from "next/server";
import { getDb, getSettings } from "@/lib/db";
import { settingsUpdateSchema } from "@/lib/validation";

export const runtime = "nodejs";

export async function GET() {
  try {
    return NextResponse.json(getSettings());
  } catch (error) {
    console.error("GET /api/settings error:", error);
    return NextResponse.json(
      { error: "No se pudo leer la configuración." },
      { status: 500 }
    );
  }
}

export async function PATCH(request: Request) {
  try {
    const body = await request.json();
    const parsed = settingsUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Datos inválidos", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const current = getSettings();
    const next = { ...current, ...parsed.data };
    const now = new Date().toISOString();

    const db = getDb();
    db.prepare(`
      UPDATE settings SET
        brand_name = ?,
        logo_url = ?,
        primary_color = ?,
        secondary_color = ?,
        contact_email = ?,
        whatsapp_number = ?,
        whatsapp_template = ?,
        exchange_rate_nio_usd = ?,
        default_iva_rate = ?,
        n8n_webhook_url = ?,
        n8n_enabled = ?,
        updated_at = ?
      WHERE id = 1
    `).run(
      next.brand_name,
      next.logo_url,
      next.primary_color,
      next.secondary_color,
      next.contact_email,
      next.whatsapp_number,
      next.whatsapp_template,
      next.exchange_rate_nio_usd,
      next.default_iva_rate,
      next.n8n_webhook_url,
      next.n8n_enabled ? 1 : 0,
      now
    );

    return NextResponse.json(getSettings());
  } catch (error) {
    console.error("PATCH /api/settings error:", error);
    return NextResponse.json(
      { error: "No se pudo actualizar la configuración." },
      { status: 500 }
    );
  }
}
