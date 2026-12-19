"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  Check,
  PackageOpen,
  Plus,
  Search,
  ShoppingBag,
  Tag,
} from "lucide-react";
import type { CatalogItem, Currency } from "@/types/domain";
import { convertAmount, formatCurrency } from "@/lib/pricing";
import { useCart } from "./cart-provider";

interface CatalogClientProps {
  items: CatalogItem[];
  exchangeRateNioUsd: number | null;
  defaultIvaRate: number;
}

export function CatalogClient({
  items,
  exchangeRateNioUsd,
  defaultIvaRate,
}: CatalogClientProps) {
  const { addItem, totalCount } = useCart();
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState<"all" | "producto" | "servicio">(
    "all"
  );
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [displayCurrency, setDisplayCurrency] = useState<Currency>("USD");
  const [justAddedId, setJustAddedId] = useState<number | null>(null);

  const categories = useMemo(() => {
    const set = new Set(items.map((i) => i.category).filter(Boolean));
    return ["all", ...Array.from(set).sort()];
  }, [items]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      if (typeFilter !== "all" && item.type !== typeFilter) return false;
      if (categoryFilter !== "all" && item.category !== categoryFilter) {
        return false;
      }
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        (item.sku ?? "").toLowerCase().includes(q)
      );
    });
  }, [items, search, typeFilter, categoryFilter]);

  function handleAdd(item: CatalogItem) {
    addItem(item, 1);
    setJustAddedId(item.id);
    window.setTimeout(() => {
      setJustAddedId((curr) => (curr === item.id ? null : curr));
    }, 1400);
  }

  return (
    <div>
      {/* Controls bar */}
      <div className="mb-6 flex flex-col gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
        <div className="relative flex-1 sm:min-w-[240px]">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--fg-muted)]" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por nombre, categoría o SKU..."
            className="w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] py-2 pl-9 pr-3 text-sm outline-none transition-colors focus:border-[var(--accent)]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={typeFilter}
            onChange={(e) =>
              setTypeFilter(e.target.value as "all" | "producto" | "servicio")
            }
            className="rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm outline-none focus:border-[var(--accent)]"
            aria-label="Filtrar por tipo"
          >
            <option value="all">Todos los tipos</option>
            <option value="producto">Productos</option>
            <option value="servicio">Servicios</option>
          </select>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm outline-none focus:border-[var(--accent)]"
            aria-label="Filtrar por categoría"
          >
            {categories.map((cat) => (
              <option key={cat} value={cat}>
                {cat === "all" ? "Todas las categorías" : cat}
              </option>
            ))}
          </select>

          <div className="inline-flex rounded-lg border border-[var(--border)] bg-[var(--bg)] p-0.5">
            {(["NIO", "USD"] as Currency[]).map((cur) => (
              <button
                key={cur}
                type="button"
                onClick={() => setDisplayCurrency(cur)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                  displayCurrency === cur
                    ? "bg-[var(--accent)] text-[var(--accent-fg)]"
                    : "text-[var(--fg-muted)] hover:text-[var(--fg)]"
                }`}
              >
                {cur}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Empty state (no invented catalog data) */}
      {items.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[var(--border)] bg-[var(--surface)] px-6 py-16 text-center">
          <PackageOpen className="mx-auto h-12 w-12 text-[var(--fg-muted)]" />
          <h2 className="mt-4 text-lg font-semibold">
            El catálogo aún no tiene productos ni servicios cargados
          </h2>
          <p className="mx-auto mt-2 max-w-md text-sm text-[var(--fg-muted)]">
            Por regla de cero datos inventados, el catálogo inicia vacío. En
            Fase 3 podrás cargar tus ítems reales manualmente o importarlos
            desde CSV y Excel (`.xlsx`), o vía <code>POST /api/catalog</code>.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link
              href="/#contacto"
              className="rounded-lg bg-[var(--accent)] px-4 py-2.5 text-sm font-medium text-[var(--accent-fg)] transition-opacity hover:opacity-90"
            >
              Solicitar información directa
            </Link>
            <Link
              href="/cotizador"
              className="rounded-lg border border-[var(--border)] bg-[var(--bg)] px-4 py-2.5 text-sm font-medium text-[var(--fg)]"
            >
              Ir al cotizador
            </Link>
          </div>
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-6 py-12 text-center">
          <p className="text-sm text-[var(--fg-muted)]">
            No se encontraron resultados con los filtros actuales.
          </p>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((item) => {
            const converted = convertAmount(
              item.base_price,
              item.base_currency,
              displayCurrency,
              exchangeRateNioUsd
            );
            const isAdded = justAddedId === item.id;

            return (
              <article
                key={item.id}
                className="flex flex-col justify-between rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 transition-colors hover:border-[var(--accent)]/50"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <span className="inline-flex items-center gap-1 rounded-full bg-[var(--surface-muted)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--fg-muted)]">
                      <Tag className="h-3 w-3" />
                      {item.category}
                    </span>
                    <span className="text-[11px] uppercase tracking-wider text-[var(--fg-muted)]">
                      {item.type}
                    </span>
                  </div>

                  <h3 className="mt-3 text-base font-semibold">{item.name}</h3>
                  {item.sku && (
                    <p className="mt-0.5 font-mono text-[11px] text-[var(--fg-muted)]">
                      SKU: {item.sku}
                    </p>
                  )}
                  {item.description && (
                    <p className="mt-2 line-clamp-3 text-sm text-[var(--fg-muted)]">
                      {item.description}
                    </p>
                  )}
                </div>

                <div className="mt-5 border-t border-[var(--border)] pt-4">
                  <div className="flex items-baseline justify-between gap-2">
                    <p className="text-lg font-semibold tabular-nums">
                      {converted !== null
                        ? formatCurrency(converted, displayCurrency)
                        : formatCurrency(item.base_price, item.base_currency)}
                    </p>
                    <span className="text-[11px] text-[var(--fg-muted)]">
                      {item.taxable
                        ? `+ IVA ${(defaultIvaRate * 100).toFixed(0)}%`
                        : "Exento IVA"}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleAdd(item)}
                    className={`mt-3 inline-flex w-full items-center justify-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition-colors ${
                      isAdded
                        ? "bg-emerald-500 text-white"
                        : "bg-[var(--accent)] text-[var(--accent-fg)] hover:opacity-90"
                    }`}
                  >
                    {isAdded ? (
                      <>
                        <Check className="h-4 w-4" />
                        Agregado
                      </>
                    ) : (
                      <>
                        <Plus className="h-4 w-4" />
                        Agregar al cotizador
                      </>
                    )}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {totalCount > 0 && (
        <div className="sticky bottom-4 mt-8 flex justify-end">
          <Link
            href="/cotizador"
            className="inline-flex items-center gap-2 rounded-full bg-[var(--accent)] px-5 py-3 text-sm font-medium text-[var(--accent-fg)] shadow-lg transition-opacity hover:opacity-90"
          >
            <ShoppingBag className="h-4 w-4" />
            Ver cotizador ({totalCount})
          </Link>
        </div>
      )}
    </div>
  );
}
