import { getSettings } from "@/lib/db";
import { sanitizeWhatsAppNumber } from "@/lib/integrations/whatsapp";
import { QuoterClient } from "@/components/quoter-client";

export const dynamic = "force-dynamic";

export default function CotizadorPage() {
  const settings = getSettings();
  const hasWhatsApp =
    sanitizeWhatsAppNumber(settings.whatsapp_number).length >= 7;

  return (
    <main className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
      <header className="mb-8">
        <p className="text-xs font-medium uppercase tracking-wider text-[var(--accent)]">
          Cotizador NIO / USD
        </p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight">
          Arma tu cotización en minutos
        </h1>
        <p className="mt-2 text-sm text-[var(--fg-muted)]">
          Calculamos subtotal, descuentos opcionales e IVA{" "}
          {(settings.default_iva_rate * 100).toFixed(0)}% por ítem.
          {settings.exchange_rate_nio_usd !== null
            ? ` Tipo de cambio: C$ ${settings.exchange_rate_nio_usd.toFixed(4)} por $1 USD.`
            : " Tipo de cambio aún sin configurar."}
        </p>
      </header>

      <QuoterClient
        exchangeRateNioUsd={settings.exchange_rate_nio_usd}
        defaultIvaRate={settings.default_iva_rate}
        hasWhatsApp={hasWhatsApp}
      />
    </main>
  );
}
