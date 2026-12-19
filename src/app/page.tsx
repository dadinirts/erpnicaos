import Link from "next/link";
import {
  ArrowRight,
  Calculator,
  Database,
  Layers,
  MessageCircle,
  ShieldCheck,
} from "lucide-react";
import { getDb, getSettings } from "@/lib/db";
import { sanitizeWhatsAppNumber } from "@/lib/integrations/whatsapp";
import { LeadForm } from "@/components/lead-form";

export const dynamic = "force-dynamic";

export default function HomePage() {
  const settings = getSettings();
  const db = getDb();
  const catalogCount = Number(
    (
      db
        .prepare("SELECT COUNT(*) AS cnt FROM catalog_items WHERE active = 1")
        .get() as { cnt: number }
    ).cnt
  );
  const waDigits = sanitizeWhatsAppNumber(settings.whatsapp_number);
  const hasWhatsApp = waDigits.length >= 7;
  const waHref = hasWhatsApp
    ? `https://wa.me/${waDigits}?text=${encodeURIComponent(
        `Hola ${settings.brand_name}, me gustaría recibir información comercial.`
      )}`
    : "#contacto";

  const pillars = [
    {
      icon: Layers,
      title: "Catálogo Digital en tiempo real",
      description:
        "Consulta productos y servicios actualizados desde el panel administrativo, con carga manual, CSV o Excel.",
    },
    {
      icon: Calculator,
      title: "Cotizador dual NIO / USD",
      description:
        "Calcula subtotales, descuentos opcionales e IVA 15% por ítem con tipo de cambio editable.",
    },
    {
      icon: Database,
      title: "Mini CRM integrado",
      description:
        "Cada solicitud y cotización se registra automáticamente para dar seguimiento por etapas comerciales.",
    },
  ];

  return (
    <main className="mx-auto max-w-6xl px-4 sm:px-6">
      {/* Hero */}
      <section className="grid gap-10 py-16 lg:grid-cols-12 lg:items-center lg:py-24">
        <div className="lg:col-span-7">
          <div className="inline-flex items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--surface)] px-3 py-1 text-xs font-medium text-[var(--fg-muted)]">
            <ShieldCheck className="h-3.5 w-3.5 text-[var(--accent)]" />
            Sistema Comercial Integrado · Nicaragua (NIO / USD)
          </div>
          <h1 className="mt-6 text-4xl font-semibold leading-[1.1] tracking-tight sm:text-5xl">
            Cotiza, organiza y cierra oportunidades desde{" "}
            <span className="text-[var(--accent)]">{settings.brand_name}</span>
          </h1>
          <p className="mt-5 max-w-xl text-base leading-relaxed text-[var(--fg-muted)]">
            Explora nuestro catálogo digital, arma tu cotización en córdobas o
            dólares con total transparencia y envíala directamente por WhatsApp
            o a nuestro equipo comercial.
          </p>

          <div className="mt-8 flex flex-wrap items-center gap-3">
            <Link
              href="/catalogo"
              className="inline-flex items-center gap-2 rounded-lg bg-[var(--accent)] px-5 py-3 text-sm font-medium text-[var(--accent-fg)] transition-opacity hover:opacity-90"
            >
              Ver catálogo digital
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/cotizador"
              className="inline-flex items-center gap-2 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-5 py-3 text-sm font-medium text-[var(--fg)] transition-colors hover:bg-[var(--surface-muted)]"
            >
              Abrir cotizador
            </Link>
            {hasWhatsApp ? (
              <a
                href={waHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-4 py-3 text-sm font-medium text-emerald-600 transition-colors hover:bg-emerald-500/20 dark:text-emerald-400"
              >
                <MessageCircle className="h-4 w-4" />
                WhatsApp directo
              </a>
            ) : (
              <a
                href="#contacto"
                className="inline-flex items-center gap-2 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-4 py-3 text-sm font-medium text-[var(--fg-muted)] transition-colors hover:text-[var(--fg)]"
              >
                <MessageCircle className="h-4 w-4" />
                Contactar equipo
              </a>
            )}
          </div>
        </div>

        {/* Status card (real data only) */}
        <div className="lg:col-span-5">
          <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-sm">
            <p className="text-xs font-medium uppercase tracking-wider text-[var(--fg-muted)]">
              Estado operativo del sistema
            </p>
            <div className="mt-5 grid grid-cols-2 gap-4">
              <div className="rounded-xl bg-[var(--surface-muted)] p-4">
                <p className="text-xs text-[var(--fg-muted)]">Ítems activos</p>
                <p className="mt-1 text-2xl font-semibold tabular-nums">
                  {catalogCount}
                </p>
              </div>
              <div className="rounded-xl bg-[var(--surface-muted)] p-4">
                <p className="text-xs text-[var(--fg-muted)]">IVA base</p>
                <p className="mt-1 text-2xl font-semibold tabular-nums">
                  {(settings.default_iva_rate * 100).toFixed(0)}%
                </p>
              </div>
              <div className="col-span-2 rounded-xl bg-[var(--surface-muted)] p-4">
                <p className="text-xs text-[var(--fg-muted)]">
                  Tipo de cambio NIO / USD
                </p>
                <p className="mt-1 text-lg font-semibold tabular-nums">
                  {settings.exchange_rate_nio_usd !== null
                    ? `C$ ${settings.exchange_rate_nio_usd.toFixed(4)} por $1 USD`
                    : "Pendiente de configurar en Dashboard"}
                </p>
              </div>
            </div>
            <p className="mt-4 text-xs text-[var(--fg-muted)]">
              Sin tarifas ni datos inventados: toda la información comercial se
              administra desde el panel interno.
            </p>
          </div>
        </div>
      </section>

      {/* Pillars */}
      <section className="border-t border-[var(--border)] py-16">
        <div className="grid gap-6 md:grid-cols-3">
          {pillars.map((pillar) => {
            const Icon = pillar.icon;
            return (
              <div
                key={pillar.title}
                className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6"
              >
                <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--surface-muted)] text-[var(--accent)]">
                  <Icon className="h-5 w-5" />
                </div>
                <h2 className="mt-4 text-base font-semibold">{pillar.title}</h2>
                <p className="mt-2 text-sm leading-relaxed text-[var(--fg-muted)]">
                  {pillar.description}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Lead Capture Section */}
      <section
        id="contacto"
        className="grid gap-10 border-t border-[var(--border)] py-16 lg:grid-cols-12 lg:items-start"
      >
        <div className="lg:col-span-5">
          <p className="text-xs font-medium uppercase tracking-wider text-[var(--accent)]">
            Contacto comercial
          </p>
          <h2 className="mt-3 text-3xl font-semibold tracking-tight">
            Cuéntanos qué necesitas
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-[var(--fg-muted)]">
            Completa tus datos y tu requerimiento quedará registrado al instante
            en nuestro CRM interno para una respuesta rápida y ordenada.
          </p>
          <div className="mt-6 space-y-2 text-sm text-[var(--fg-muted)]">
            <p>
              WhatsApp oficial:{" "}
              <strong className="text-[var(--fg)]">
                {hasWhatsApp
                  ? settings.whatsapp_number
                  : "Se activará al configurarlo en el Dashboard"}
              </strong>
            </p>
            {settings.contact_email && (
              <p>
                Correo:{" "}
                <strong className="text-[var(--fg)]">
                  {settings.contact_email}
                </strong>
              </p>
            )}
          </div>
        </div>
        <div className="lg:col-span-7">
          <LeadForm />
        </div>
      </section>

      <footer className="border-t border-[var(--border)] py-8 text-center text-xs text-[var(--fg-muted)]">
        © {new Date().getFullYear()} {settings.brand_name} · Sistema Web Opción
        C
      </footer>
    </main>
  );
}
