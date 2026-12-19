"use client";

import { useState } from "react";
import { CheckCircle2, Loader2, Send } from "lucide-react";

export function LeadForm() {
  const [form, setForm] = useState({
    name: "",
    company: "",
    phone: "",
    email: "",
    city: "",
    notes: "",
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submittedId, setSubmittedId] = useState<number | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const res = await fetch("/api/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, source: "landing" }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "No se pudo registrar tu solicitud.");
        return;
      }
      setSubmittedId(Number(data.id));
      setForm({
        name: "",
        company: "",
        phone: "",
        email: "",
        city: "",
        notes: "",
      });
    } catch {
      setError("Error de red al enviar la solicitud.");
    } finally {
      setSubmitting(false);
    }
  }

  if (submittedId !== null) {
    return (
      <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/5 p-8 text-center">
        <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-500" />
        <h3 className="mt-4 text-lg font-semibold">Solicitud registrada</h3>
        <p className="mt-2 text-sm text-[var(--fg-muted)]">
          Tu consulta quedó guardada en nuestro CRM (referencia #{submittedId}).
          Te contactaremos pronto por WhatsApp o teléfono.
        </p>
        <button
          type="button"
          onClick={() => setSubmittedId(null)}
          className="mt-6 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-4 py-2 text-sm font-medium text-[var(--fg)] transition-colors hover:bg-[var(--surface-muted)]"
        >
          Enviar otra consulta
        </button>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-4 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 sm:p-8"
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label
            htmlFor="lead-name"
            className="mb-1.5 block text-xs font-medium text-[var(--fg-muted)]"
          >
            Nombre completo *
          </label>
          <input
            id="lead-name"
            required
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            placeholder="Tu nombre"
            className="w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2.5 text-sm outline-none transition-colors focus:border-[var(--accent)]"
          />
        </div>
        <div>
          <label
            htmlFor="lead-company"
            className="mb-1.5 block text-xs font-medium text-[var(--fg-muted)]"
          >
            Empresa / Negocio
          </label>
          <input
            id="lead-company"
            value={form.company}
            onChange={(e) => setForm({ ...form, company: e.target.value })}
            placeholder="Opcional"
            className="w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2.5 text-sm outline-none transition-colors focus:border-[var(--accent)]"
          />
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label
            htmlFor="lead-phone"
            className="mb-1.5 block text-xs font-medium text-[var(--fg-muted)]"
          >
            WhatsApp / Teléfono *
          </label>
          <input
            id="lead-phone"
            required
            type="tel"
            value={form.phone}
            onChange={(e) => setForm({ ...form, phone: e.target.value })}
            placeholder="+505 ..."
            className="w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2.5 text-sm outline-none transition-colors focus:border-[var(--accent)]"
          />
        </div>
        <div>
          <label
            htmlFor="lead-city"
            className="mb-1.5 block text-xs font-medium text-[var(--fg-muted)]"
          >
            Ciudad
          </label>
          <input
            id="lead-city"
            value={form.city}
            onChange={(e) => setForm({ ...form, city: e.target.value })}
            placeholder="Ej. Managua, León..."
            className="w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2.5 text-sm outline-none transition-colors focus:border-[var(--accent)]"
          />
        </div>
      </div>

      <div>
        <label
          htmlFor="lead-email"
          className="mb-1.5 block text-xs font-medium text-[var(--fg-muted)]"
        >
          Correo electrónico
        </label>
        <input
          id="lead-email"
          type="email"
          value={form.email}
          onChange={(e) => setForm({ ...form, email: e.target.value })}
          placeholder="Opcional"
          className="w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2.5 text-sm outline-none transition-colors focus:border-[var(--accent)]"
        />
      </div>

      <div>
        <label
          htmlFor="lead-notes"
          className="mb-1.5 block text-xs font-medium text-[var(--fg-muted)]"
        >
          ¿Qué necesitas cotizar o consultar?
        </label>
        <textarea
          id="lead-notes"
          rows={3}
          value={form.notes}
          onChange={(e) => setForm({ ...form, notes: e.target.value })}
          placeholder="Cuéntanos brevemente tu requerimiento..."
          className="w-full resize-none rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2.5 text-sm outline-none transition-colors focus:border-[var(--accent)]"
        />
      </div>

      {error && (
        <p className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-500">
          {error}
        </p>
      )}

      <button
        type="submit"
        disabled={submitting}
        className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[var(--accent)] px-5 py-3 text-sm font-medium text-[var(--accent-fg)] transition-opacity hover:opacity-90 disabled:opacity-60"
      >
        {submitting ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" />
            Enviando...
          </>
        ) : (
          <>
            <Send className="h-4 w-4" />
            Enviar consulta al equipo
          </>
        )}
      </button>
    </form>
  );
}
