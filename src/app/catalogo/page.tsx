import { getDb, getSettings } from "@/lib/db";
import type { CatalogItem, CatalogItemType, Currency } from "@/types/domain";
import { CatalogClient } from "@/components/catalog-client";

export const dynamic = "force-dynamic";

export default function CatalogoPage() {
  const settings = getSettings();
  const db = getDb();

  const rows = db
    .prepare(
      "SELECT * FROM catalog_items WHERE active = 1 ORDER BY category ASC, name ASC"
    )
    .all() as Record<string, unknown>[];

  const items: CatalogItem[] = rows.map((row) => ({
    id: Number(row.id),
    sku: row.sku ? String(row.sku) : null,
    name: String(row.name),
    description: String(row.description ?? ""),
    type: String(row.type) as CatalogItemType,
    category: String(row.category ?? "General"),
    base_price: Number(row.base_price),
    base_currency: String(row.base_currency) as Currency,
    taxable: Boolean(row.taxable),
    active: Boolean(row.active),
    image_url: String(row.image_url ?? ""),
    created_at: String(row.created_at),
    updated_at: String(row.updated_at),
  }));

  return (
    <main className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
      <header className="mb-8">
        <p className="text-xs font-medium uppercase tracking-wider text-[var(--accent)]">
          Catálogo Digital
        </p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight">
          Productos y servicios disponibles
        </h1>
        <p className="mt-2 text-sm text-[var(--fg-muted)]">
          Alterna entre córdobas (NIO) y dólares (USD) y agrega ítems a tu
          cotización.
          {settings.exchange_rate_nio_usd !== null
            ? ` Tipo de cambio vigente: C$ ${settings.exchange_rate_nio_usd.toFixed(4)}.`
            : " Tipo de cambio aún sin configurar."}
        </p>
      </header>

      <CatalogClient
        items={items}
        exchangeRateNioUsd={settings.exchange_rate_nio_usd}
        defaultIvaRate={settings.default_iva_rate}
      />
    </main>
  );
}
