import { getDb, getSettings } from "@/lib/db";

/**
 * Redacta query params sensibles antes de persistir la URL en n8n_logs.
 */
export function redactWebhookUrl(rawUrl: string): string {
  try {
    const url = new URL(rawUrl);
    if (url.search) {
      url.search = "?[redacted]";
    }
    url.username = "";
    url.password = "";
    return url.toString();
  } catch {
    return "[invalid-url]";
  }
}

/**
 * Adaptador desacoplado para n8n (Semana 4).
 * El contrato JSON definitivo está marcado como TBD en SPEC.md.
 * Nunca bloquea el guardado del lead ni de la cotización.
 */
export async function dispatchN8nEvent(
  event: string,
  payload: Record<string, unknown>
): Promise<{
  skipped: boolean;
  ok: boolean;
  statusCode?: number;
  error?: string;
}> {
  const settings = getSettings();

  if (!settings.n8n_enabled || !settings.n8n_webhook_url) {
    return { skipped: true, ok: true };
  }

  const webhookUrl = settings.n8n_webhook_url;
  const redactedUrl = redactWebhookUrl(webhookUrl);
  const now = new Date().toISOString();
  const db = getDb();

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5000);

  try {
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

    db.prepare(`
      INSERT INTO n8n_logs (event, webhook_url, status_code, ok, error_message, created_at)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(
      event,
      redactedUrl,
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
    `).run(event, redactedUrl, message, now);

    return { skipped: false, ok: false, error: message };
  } finally {
    clearTimeout(timeout);
  }
}
