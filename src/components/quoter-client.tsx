"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  Loader2,
  MessageCircle,
  Minus,
  Plus,
  ShoppingBag,
  Trash2,
} from "lucide-react";
import type { Currency, DiscountType } from "@/types/domain";
import { calculateQuoteTotals, formatCurrency } from "@/lib/pricing";
import { useCart } from "./cart-provider";

interface QuoterClientProps {
  exchangeRateNioUsd: number | null;
  defaultIvaRate: number;
  hasWhatsApp: boolean;
}

interface QuoteResult {
  id: number;
  quote_number: string;
  lead_id: number;
  whatsapp_url: string | null;
  totalNio: number | null;
  totalUsd: number | null;
}

export function QuoterClient({
  exchangeRateNioUsd,
  defaultIvaRate,
  hasWhatsApp,
}: QuoterClientProps) {
  const { entries, updateQuantity, removeItem, clearCart } = useCart();
  const [displayCurrency, setDisplayCurrency] = useState<Currency>("NIO");
  const [discountType, setDiscountType] = useState<DiscountType>("none");
  const [discountValue, setDiscountValue] = useState(0);
  const [lead, setLead] = useState({
    name: "",
    company: "",
    phone: "",
    email: "",
    city: "",
    notes: "",
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<QuoteResult | null>(null);

  const preview = useMemo(() => {
    try {
      const totals = calculateQuoteTotals({
        items: entries.map((e) => ({
          catalog_item_id: e.item.id,
          name: e.item.name,
          unit_price: e.item.base_price,
          currency: e.item.base_currency,
          quantity: e.quantity,
          taxable: e.item.taxable,
        })),
        displayCurrency,
        exchangeRateNioUsd,
        ivaRate: defaultIvaRate,
        discountType,
        discountValue,
      });
      return { totals, error: null as string | null };
    } catch (err) {
      return {
        totals: null,
        error: err instanceof Error ? err.message : "Error de cálculo",
      };
    }
  }, [
    entries,
    displayCurrency,
    exchangeRateNioUsd,
    defaultIvaRate,
    discountType,
    discountValue,
  ]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (entries.length === 0) return;
    setError(null);
    setSubmitting(true);

    try {
      const res = await fetch("/api/quotes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          lead: { ...lead, source: "cotizador" },
          display_currency: displayCurrency,
          discount_type: discountType,
          discount_value: discountType === "none" ? 0 : discountValue,
          items: entries.map((entry) => ({
            catalog_item_id: entry.item.id,
            quantity: entry.quantity,
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "No se pudo generar la cotización.");
        return;
      }
      setResult(data as QuoteResult);
      clearCart();
    } catch {
      setError("Error de red al guardar la cotización.");
    } finally {
      setSubmitting(false);
    }
  }

  if (result) {
    return (
      <div className="mx-auto max-w-2xl rounded-2xl border border-emerald-500/30 bg-emerald-500/5 p-8 text-center">
        <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-500" />
        <h2 className="mt-4 text-2xl font-semibold">
          Cotización {result.quote_number} creada
        </h2>
        <p className="mt-2 text-sm text-[var(--fg-muted)]">
          Quedó registrada en el Mini CRM interno junto con los datos de
          contacto (Lead #{result.lead_id}).
        </p>

        <div className="mt-6 flex flex-wrap justify-center gap-4 text-sm">
          {result.totalNio !== null && (
            <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3">
              <p className="text-xs text-[var(--fg-muted)]">Total NIO</p>
              <p className="font-semibold tabular-nums">
                {formatCurrency(result.totalNio, "NIO")}
              </p>
            </div>
          )}
          {result.totalUsd !== null && (
            <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3">
              <p className="text-xs text-[var(--fg-muted)]">Total USD</p>
              <p className="font-semibold tabular-nums">
                {formatCurrency(result.totalUsd, "USD")}
              </p>
            </div>
          )}
        </div>

        <div className="mt-8 flex flex-wrap justify-center gap-3">
          {result.whatsapp_url ? (
            <a
              href={result.whatsapp_url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-5 py-3 text-sm font-medium text-white transition-opacity hover:opacity-90"
            >
              <MessageCircle className="h-4 w-4" />
              Enviar resumen por WhatsApp
            </a>
          ) : (
            <p className="w-full text-xs text-[var(--fg-muted)]">
              El botón de WhatsApp se activará automáticamente cuando configures
              el número oficial +505 en el Dashboard (Fase 3).
            </p>
          )}
          <Link
            href="/catalogo"
            onClick={() => setResult(null)}
            className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-5 py-3 text-sm font-medium"
          >
            Volver al catálogo
          </Link>
        </div>
      </div>
    );
  }

  if (entries.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-[var(--border)] bg-[var(--surface)] px-6 py-16 text-center">
        <ShoppingBag className="mx-auto h-12 w-12 text-[var(--fg-muted)]" />
        <h2 className="mt-4 text-lg font-semibold">
          Tu cotizador está vacío
        </h2>
        <p className="mx-auto mt-2 max-w-md text-sm text-[var(--fg-muted)]">
          Agrega productos o servicios desde el catálogo digital para calcular
          subtotales, descuentos, IVA 15% y totales en NIO / USD.
        </p>
        <Link
          href="/catalogo"
          className="mt-6 inline-flex rounded-lg bg-[var(--accent)] px-5 py-2.5 text-sm font-medium text-[var(--accent-fg)] transition-opacity hover:opacity-90"
        >
          Explorar catálogo
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="grid gap-8 lg:grid-cols-12">
      {/* Left: Cart items + controls */}
      <div className="space-y-6 lg:col-span-7">
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-base font-semibold">Ítems seleccionados</h2>
            <div className="inline-flex rounded-lg border border-[var(--border)] bg-[var(--bg)] p-0.5">
              {(["NIO", "USD"] as Currency[]).map((cur) => (
                <button
                  key={cur}
                  type="button"
                  onClick={() => setDisplayCurrency(cur)}
                  className={`rounded-md px-3 py-1 text-xs font-medium ${
                    displayCurrency === cur
                      ? "bg-[var(--accent)] text-[var(--accent-fg)]"
                      : "text-[var(--fg-muted)]"
                  }`}
                >
                  {cur}
                </button>
              ))}
            </div>
          </div>

          <ul className="divide-y divide-[var(--border)]">
            {entries.map((entry) => (
              <li
                key={entry.item.id}
                className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div>
                  <p className="text-sm font-medium">{entry.item.name}</p>
                  <p className="text-xs text-[var(--fg-muted)]">
                    {formatCurrency(
                      entry.item.base_price,
                      entry.item.base_currency
                    )}{" "}
                    · {entry.item.taxable ? "Aplica IVA" : "Exento IVA"}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      updateQuantity(entry.item.id, entry.quantity - 1)
                    }
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border)] hover:bg-[var(--surface-muted)]"
                    aria-label="Disminuir cantidad"
                  >
                    <Minus className="h-3.5 w-3.5" />
                  </button>
                  <span className="min-w-8 text-center text-sm font-medium tabular-nums">
                    {entry.quantity}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      updateQuantity(entry.item.id, entry.quantity + 1)
                    }
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border)] hover:bg-[var(--surface-muted)]"
                    aria-label="Aumentar cantidad"
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => removeItem(entry.item.id)}
                    className="ml-2 inline-flex h-8 w-8 items-center justify-center rounded-lg text-[var(--fg-muted)] hover:bg-red-500/10 hover:text-red-500"
                    aria-label="Eliminar ítem"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </li>
            ))}
          </ul>

          {/* Discount control */}
          <div className="mt-4 flex flex-wrap items-end gap-3 border-t border-[var(--border)] pt-4">
            <div>
              <label
                htmlFor="discount-type"
                className="mb-1 block text-xs font-medium text-[var(--fg-muted)]"
              >
                Descuento opcional
              </label>
              <select
                id="discount-type"
                value={discountType}
                onChange={(e) =>
                  setDiscountType(e.target.value as DiscountType)
                }
                className="rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm"
              >
                <option value="none">Sin descuento</option>
                <option value="percent">Porcentaje (%)</option>
                <option value="fixed">Monto fijo ({displayCurrency})</option>
              </select>
            </div>
            {discountType !== "none" && (
              <div>
                <label
                  htmlFor="discount-value"
                  className="mb-1 block text-xs font-medium text-[var(--fg-muted)]"
                >
                  Valor
                </label>
                <input
                  id="discount-value"
                  type="number"
                  min="0"
                  step="0.01"
                  value={discountValue}
                  onChange={(e) =>
                    setDiscountValue(Number(e.target.value) || 0)
                  }
                  className="w-32 rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm tabular-nums"
                />
              </div>
            )}
          </div>
        </div>

        {/* Lead info */}
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5">
          <h2 className="mb-4 text-base font-semibold">Tus datos</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <input
              required
              value={lead.name}
              onChange={(e) => setLead({ ...lead, name: e.target.value })}
              placeholder="Nombre completo *"
              className="rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2.5 text-sm outline-none focus:border-[var(--accent)]"
            />
            <input
              value={lead.company}
              onChange={(e) => setLead({ ...lead, company: e.target.value })}
              placeholder="Empresa (opcional)"
              className="rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2.5 text-sm outline-none focus:border-[var(--accent)]"
            />
            <input
              required
              type="tel"
              value={lead.phone}
              onChange={(e) => setLead({ ...lead, phone: e.target.value })}
              placeholder="WhatsApp / Teléfono *"
              className="rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2.5 text-sm outline-none focus:border-[var(--accent)]"
            />
            <input
              value={lead.city}
              onChange={(e) => setLead({ ...lead, city: e.target.value })}
              placeholder="Ciudad (opcional)"
              className="rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2.5 text-sm outline-none focus:border-[var(--accent)]"
            />
            <input
              type="email"
              value={lead.email}
              onChange={(e) => setLead({ ...lead, email: e.target.value })}
              placeholder="Correo electrónico (opcional)"
              className="rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2.5 text-sm outline-none focus:border-[var(--accent)] sm:col-span-2"
            />
            <textarea
              rows={2}
              value={lead.notes}
              onChange={(e) => setLead({ ...lead, notes: e.target.value })}
              placeholder="Notas adicionales para tu cotización..."
              className="resize-none rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2.5 text-sm outline-none focus:border-[var(--accent)] sm:col-span-2"
            />
          </div>
        </div>
      </div>

      {/* Right: Summary card */}
      <aside className="lg:col-span-5">
        <div className="sticky top-24 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6">
          <h2 className="text-base font-semibold">Resumen de cotización</h2>

          {preview.error ? (
            <p className="mt-4 rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-600 dark:text-amber-400">
              {preview.error}
            </p>
          ) : (
            preview.totals && (
              <dl className="mt-5 space-y-3 text-sm">
                <div className="flex justify-between">
                  <dt className="text-[var(--fg-muted)]">Subtotal</dt>
                  <dd className="tabular-nums">
                    {formatCurrency(preview.totals.subtotal, displayCurrency)}
                  </dd>
                </div>
                {preview.totals.discountAmount > 0 && (
                  <div className="flex justify-between text-emerald-600 dark:text-emerald-400">
                    <dt>Descuento</dt>
                    <dd className="tabular-nums">
                      -
                      {formatCurrency(
                        preview.totals.discountAmount,
                        displayCurrency
                      )}
                    </dd>
                  </div>
                )}
                <div className="flex justify-between">
                  <dt className="text-[var(--fg-muted)]">
                    IVA ({(defaultIvaRate * 100).toFixed(0)}%)
                  </dt>
                  <dd className="tabular-nums">
                    {formatCurrency(preview.totals.ivaAmount, displayCurrency)}
                  </dd>
                </div>
                <div className="border-t border-[var(--border)] pt-3">
                  <div className="flex justify-between text-base font-semibold">
                    <dt>Total ({displayCurrency})</dt>
                    <dd className="tabular-nums">
                      {formatCurrency(
                        preview.totals.totalDisplay,
                        displayCurrency
                      )}
                    </dd>
                  </div>
                  <p className="mt-1 text-right text-xs text-[var(--fg-muted)] tabular-nums">
                    {displayCurrency === "NIO"
                      ? `Equivalente: ${formatCurrency(preview.totals.totalUsd, "USD")}`
                      : `Equivalente: ${formatCurrency(preview.totals.totalNio, "NIO")}`}
                  </p>
                </div>
              </dl>
            )
          )}

          {error && (
            <p className="mt-4 rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-500">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting || Boolean(preview.error)}
            className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[var(--accent)] px-5 py-3 text-sm font-medium text-[var(--accent-fg)] transition-opacity hover:opacity-90 disabled:opacity-60"
          >
            {submitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Generando cotización...
              </>
            ) : (
              <>
                <MessageCircle className="h-4 w-4" />
                Confirmar y guardar cotización
              </>
            )}
          </button>

          <p className="mt-3 text-center text-[11px] text-[var(--fg-muted)]">
            {hasWhatsApp
              ? "Al confirmar podrás enviar el resumen directo por WhatsApp."
              : "La cotización se guardará en el CRM. El enlace wa.me se activará al configurar WhatsApp en el Dashboard."}
          </p>
        </div>
      </aside>
    </form>
  );
}
