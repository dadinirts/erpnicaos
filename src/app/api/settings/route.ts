import { NextResponse } from "next/server";
import { isAuthenticatedRequest, requireAdmin } from "@/lib/auth";
import { getDb, getSettings } from "@/lib/db";
import { parseJsonBody } from "@/lib/http";
import { settingsUpdateSchema } from "@/lib/validation";

export const runtime = "nodejs";

export async function GET(request: Request) {
  try {
    const settings = getSettings();
    if (isAuthenticatedRequest(request)) {
      return NextResponse.json(settings);
    }

    // Sanitized public projection (never expose webhook URLs or internal secrets)
    return NextResponse.json({
      id: settings.id,
      brand_name: settings.brand_name,
      logo_url: settings.logo_url,
      primary_color: settings.primary_color,
      secondary_color: settings.secondary_color,
      contact_email: settings.contact_email,
      whatsapp_number: settings.whatsapp_number,
      exchange_rate_nio_usd: settings.exchange_rate_nio_usd,
      default_iva_rate: settings.default_iva_rate,
      updated_at: settings.updated_at,
    });
  } catch (error) {
    console.error("GET /api/settings error:", error);
    return NextResponse.json(
      { error: "No se pudo leer la configuración." },
      { status: 500 }
    );
  }
}

export async function PATCH(request: Request) {
  const denied = requireAdmin(request);
  if (denied) return denied;

  const body = await parseJsonBody(request);
  if (!body.ok) return body.response;

  const parsed = settingsUpdateSchema.safeParse(body.data);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Datos inválidos", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  try {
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
