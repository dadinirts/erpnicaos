import { getDb, getSettings } from "@/lib/db";
import { CheckCircle2, Database, Layers, MessageSquare, Settings2 } from "lucide-react";

export const dynamic = "force-dynamic";

export default function HomePage() {
  const settings = getSettings();
  const db = getDb();
  const catalogCount = Number(
    (
      db.prepare("SELECT COUNT(*) AS cnt FROM catalog_items").get() as {
        cnt: number;
      }
    ).cnt
  );
  const leadsCount = Number(
    (db.prepare("SELECT COUNT(*) AS cnt FROM leads").get() as { cnt: number })
      .cnt
  );
  const quotesCount = Number(
    (db.prepare("SELECT COUNT(*) AS cnt FROM quotes").get() as { cnt: number })
      .cnt
  );

  const metrics = [
    { label: "Productos / Servicios", value: catalogCount, icon: Layers },
    { label: "Leads en CRM", value: leadsCount, icon: Database },
    { label: "Cotizaciones", value: quotesCount, icon: MessageSquare },
  ];

  return (
    <main className="mx-auto max-w-5xl px-6 py-16">
      <header className="mb-12 flex flex-col gap-4 border-b border-[var(--border)] pb-8 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <span className="inline-flex items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--surface)] px-3 py-1 text-xs font-medium text-[var(--fg-muted)]">
            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
            Fase 1 — Base Técnica Lista
          </span>
          <h1 className="mt-4 text-4xl font-semibold tracking-tight">
            {settings.brand_name}
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-[var(--fg-muted)]">
            Sistema Web Opción C: Landing Comercial + Catálogo Digital +
            Cotizador NIO/USD + Mini CRM interno. Cero datos inventados en la
            base inicial.
          </p>
        </div>
        <div className="text-xs text-[var(--fg-muted)]">
          IVA base: <strong className="text-[var(--fg)]">{(settings.default_iva_rate * 100).toFixed(0)}%</strong>
          {" · "}
          T/C NIO/USD:{" "}
          <strong className="text-[var(--fg)]">
            {settings.exchange_rate_nio_usd ?? "Sin configurar"}
          </strong>
        </div>
      </header>

      <section className="grid gap-4 sm:grid-cols-3">
        {metrics.map((m) => {
          const Icon = m.icon;
          return (
            <div
              key={m.label}
              className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-6"
            >
              <div className="flex items-center justify-between text-[var(--fg-muted)]">
                <span className="text-sm">{m.label}</span>
                <Icon className="h-4 w-4" />
              </div>
              <p className="mt-3 text-3xl font-semibold tabular-nums">
                {m.value}
              </p>
            </div>
          );
        })}
      </section>

      <section className="mt-8 grid gap-4 sm:grid-cols-2">
        <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-6">
          <div className="flex items-center gap-2 text-sm font-medium">
            <Settings2 className="h-4 w-4 text-[var(--accent)]" />
            Configuración dinámica actual
          </div>
          <ul className="mt-4 space-y-2 text-sm text-[var(--fg-muted)]">
            <li>
              WhatsApp oficial:{" "}
              <strong className="text-[var(--fg)]">
                {settings.whatsapp_number || "Por configurar en Fase 3"}
              </strong>
            </li>
            <li>
              Webhook n8n:{" "}
              <strong className="text-[var(--fg)]">
                {settings.n8n_enabled && settings.n8n_webhook_url
                  ? "Activo"
                  : "Pendiente (Semana 4)"}
              </strong>
            </li>
            <li>
              Base de datos:{" "}
              <strong className="text-[var(--fg)]">SQLite local (node:sqlite)</strong>
            </li>
          </ul>
        </div>

        <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-6">
          <div className="text-sm font-medium">API Routes activas (Fase 1)</div>
          <ul className="mt-4 space-y-1.5 font-mono text-xs text-[var(--fg-muted)]">
            <li>GET / PATCH /api/settings</li>
            <li>GET / POST /api/catalog</li>
            <li>PATCH / DELETE /api/catalog/[id]</li>
            <li>GET / POST /api/leads</li>
            <li>PATCH /api/leads/[id]</li>
            <li>GET / POST /api/quotes</li>
          </ul>
        </div>
      </section>
    </main>
  );
}
