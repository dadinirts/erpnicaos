import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { getDb, getSettings } from "@/lib/db";
import { parseJsonBody } from "@/lib/http";
import { calculateQuoteTotals } from "@/lib/pricing";
import { quoteCreateSchema } from "@/lib/validation";
import { buildWhatsAppQuoteUrl } from "@/lib/integrations/whatsapp";
import { dispatchN8nEvent } from "@/lib/integrations/n8n";
import type { Currency } from "@/types/domain";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const denied = requireAdmin(request);
  if (denied) return denied;

  try {
    const db = getDb();
    const quotes = db
      .prepare(`
        SELECT q.*, l.name AS lead_name, l.phone AS lead_phone, l.company AS lead_company
        FROM quotes q
        JOIN leads l ON l.id = q.lead_id
        ORDER BY q.id DESC
      `)
      .all() as Record<string, unknown>[];

    return NextResponse.json(quotes);
  } catch (error) {
    console.error("GET /api/quotes error:", error);
    return NextResponse.json(
      { error: "No se pudieron consultar las cotizaciones." },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  const body = await parseJsonBody(request);
  if (!body.ok) return body.response;

  const parsed = quoteCreateSchema.safeParse(body.data);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Datos inválidos", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  try {
    const db = getDb();
    const settings = getSettings();
    const { lead, display_currency, discount_type, discount_value, items } =
      parsed.data;

    // Resolve real catalog items from DB (never trust client prices)
    const pricingItems = items.map((reqItem) => {
      const row = db
        .prepare("SELECT * FROM catalog_items WHERE id = ? AND active = 1")
        .get(reqItem.catalog_item_id) as Record<string, unknown> | undefined;
      if (!row) {
        throw new Error(
          `El ítem #${reqItem.catalog_item_id} no existe o está inactivo.`
        );
      }
      return {
        catalog_item_id: Number(row.id),
        name: String(row.name),
        unit_price: Number(row.base_price),
        currency: String(row.base_currency) as Currency,
        quantity: reqItem.quantity,
        taxable: Boolean(row.taxable),
      };
    });

    const totals = calculateQuoteTotals({
      items: pricingItems,
      displayCurrency: display_currency,
      exchangeRateNioUsd: settings.exchange_rate_nio_usd,
      ivaRate: settings.default_iva_rate,
      discountType: discount_type,
      discountValue: discount_value,
    });

    const now = new Date().toISOString();
    const year = new Date().getFullYear();

    // Atomic transaction: lead + quote + unique quote_number + quote_items
    let leadId = 0;
    let quoteId = 0;
    let quoteNumber = "";

    db.exec("BEGIN IMMEDIATE");
    try {
      const leadInsert = db
        .prepare(`
          INSERT INTO leads (name, company, phone, email, city, source, stage, notes, created_at, updated_at)
          VALUES (?, ?, ?, ?, ?, 'cotizador', 'cotizado', ?, ?, ?)
        `)
        .run(
          lead.name,
          lead.company,
          lead.phone,
          lead.email,
          lead.city,
          lead.notes,
          now,
          now
        );

      leadId = Number(leadInsert.lastInsertRowid);

      const placeholderNumber = `TMP-${leadId}-${Date.now()}`;
      const quoteInsert = db
        .prepare(`
          INSERT INTO quotes (
            quote_number, lead_id, display_currency, exchange_rate_used,
            subtotal, discount_type, discount_value, discount_amount,
            iva_rate, iva_amount, total_nio, total_usd, status, created_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'enviada', ?)
        `)
        .run(
          placeholderNumber,
          leadId,
          display_currency,
          settings.exchange_rate_nio_usd,
          totals.subtotal,
          discount_type,
          discount_value,
          totals.discountAmount,
          settings.default_iva_rate,
          totals.ivaAmount,
          totals.totalNio,
          totals.totalUsd,
          now
        );

      quoteId = Number(quoteInsert.lastInsertRowid);
      quoteNumber = `COT-${year}-${String(quoteId).padStart(6, "0")}`;

      db.prepare("UPDATE quotes SET quote_number = ? WHERE id = ?").run(
        quoteNumber,
        quoteId
      );

      const insertItemStmt = db.prepare(`
        INSERT INTO quote_items (
          quote_id, catalog_item_id, item_name_snapshot,
          unit_price, currency, quantity, taxable,
          line_subtotal, line_iva, line_total
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);

      for (const item of totals.items) {
        insertItemStmt.run(
          quoteId,
          item.catalog_item_id,
          item.item_name_snapshot,
          item.unit_price,
          item.currency,
          item.quantity,
          item.taxable ? 1 : 0,
          item.line_subtotal,
          item.line_iva,
          item.line_total
        );
      }

      db.exec("COMMIT");
    } catch (txErr) {
      db.exec("ROLLBACK");
      throw txErr;
    }

    const whatsappUrl = buildWhatsAppQuoteUrl({
      whatsappNumber: settings.whatsapp_number,
      brandName: settings.brand_name,
      lead: {
        name: lead.name,
        company: lead.company,
        phone: lead.phone,
      },
      quote: {
        quote_number: quoteNumber,
        display_currency,
        subtotal: totals.subtotal,
        discount_amount: totals.discountAmount,
        iva_amount: totals.ivaAmount,
        total_nio: totals.totalNio,
        total_usd: totals.totalUsd,
      },
      items: totals.items,
    });

    // Bounded non-blocking await (5s timeout inside adapter)
    await dispatchN8nEvent("quote.created", {
      quote_id: quoteId,
      quote_number: quoteNumber,
      lead_id: leadId,
      display_currency,
      totals,
    });

    return NextResponse.json(
      {
        id: quoteId,
        quote_number: quoteNumber,
        lead_id: leadId,
        whatsapp_url: whatsappUrl,
        ...totals,
      },
      { status: 201 }
    );
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "No se pudo crear la cotización.";
    const status =
      message.includes("tipo de cambio") || message.includes("no existe")
        ? 400
        : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
