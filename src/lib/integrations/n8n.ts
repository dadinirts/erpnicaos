import { getDb, getSettings } from "@/lib/db";

/**
 * Adaptador desacoplado para n8n (Semana 4).
 * El contrato JSON definitivo está marcado como TBD en SPEC.md.
 * Nunca bloquea el guardado del lead ni de la cotización.
 */
export async function dispatchN8nEvent(
  event: string,
  payload: Record<string, unknown>
): Promise<{ skipped: boolean; ok: boolean; statusCode?: number; error?: string }> {
  const settings = getSettings();

  if (!settings.n8n_enabled || !settings.n8n_webhook_url) {
    return { skipped: true, ok: true };
  }

  const webhookUrl = settings.n8n_webhook_url;
  const now = new Date().toISOString();
  const db = getDb();

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);
    const response = await fetch(webhookUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        event,
        timestamp: now,
        data: payload,
      }),
      signal: controller.signal,
    });
    clearTimeout(timeout);

    db.prepare(`
      INSERT INTO n8n_logs (event, webhook_url, status_code, ok, error_message, created_at)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(
      event,
      webhookUrl,
      response.status,
      response.ok ? 1 : 0,
      response.ok ? null : `HTTP ${response.status}`,
      now
    );

    return { skipped: false, ok: response.ok, statusCode: response.status };
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown webhook error";
    db.prepare(`
      INSERT INTO n8n_logs (event, webhook_url, status_code, ok, error_message, created_at)
      VALUES (?, ?, NULL, 0, ?, ?)
    `).run(event, webhookUrl, message, now);

    return { skipped: false, ok: false, error: message };
  }
}
