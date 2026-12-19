import { beforeEach, describe, expect, it } from "vitest";
import { getDb } from "@/lib/db";
import { redactWebhookUrl } from "@/lib/integrations/n8n";
import { GET as getSettingsRoute, PATCH as patchSettingsRoute } from "@/app/api/settings/route";
import { GET as getCatalogRoute, POST as postCatalogRoute } from "@/app/api/catalog/route";
import { PATCH as patchCatalogRoute, DELETE as deleteCatalogRoute } from "@/app/api/catalog/[id]/route";
import { GET as getLeadsRoute, POST as postLeadsRoute } from "@/app/api/leads/route";
import { GET as getQuotesRoute, POST as postQuotesRoute } from "@/app/api/quotes/route";

const TEST_ADMIN_TOKEN = "test-admin-secret-token";

function adminHeaders(extra: Record<string, string> = {}) {
  return {
    Authorization: `Bearer ${TEST_ADMIN_TOKEN}`,
    "Content-Type": "application/json",
    ...extra,
  };
}

describe("API hardening suite (A1, A3, M3, M4)", () => {
  beforeEach(() => {
    process.env.ADMIN_TOKEN = TEST_ADMIN_TOKEN;
    process.env.ERPNICAOS_DB_PATH = ":memory:";
    global.__erpnicaosDb = undefined;
    // Initialize fresh in-memory DB
    getDb();
  });

  it("blocks unauthenticated access to sensitive routes with 401 (A1)", async () => {
    expect((await getLeadsRoute(new Request("http://localhost/api/leads"))).status).toBe(401);
    expect((await getQuotesRoute(new Request("http://localhost/api/quotes"))).status).toBe(401);
    expect(
      (
        await postCatalogRoute(
          new Request("http://localhost/api/catalog", {
            method: "POST",
            body: JSON.stringify({ name: "X", base_price: 10 }),
          })
        )
      ).status
    ).toBe(401);
    expect(
      (
        await patchCatalogRoute(
          new Request("http://localhost/api/catalog/1", {
            method: "PATCH",
            body: JSON.stringify({ name: "Y" }),
          }),
          { params: Promise.resolve({ id: "1" }) }
        )
      ).status
    ).toBe(401);
    expect(
      (
        await deleteCatalogRoute(
          new Request("http://localhost/api/catalog/1", { method: "DELETE" }),
          { params: Promise.resolve({ id: "1" }) }
        )
      ).status
    ).toBe(401);
    expect(
      (
        await patchSettingsRoute(
          new Request("http://localhost/api/settings", {
            method: "PATCH",
            body: JSON.stringify({ brand_name: "HACK" }),
          })
        )
      ).status
    ).toBe(401);
  });

  it("sanitizes GET /api/settings for public callers (A1)", async () => {
    const patchRes = await patchSettingsRoute(
      new Request("http://localhost/api/settings", {
        method: "PATCH",
        headers: adminHeaders(),
        body: JSON.stringify({
          n8n_webhook_url: "https://n8n.example.com/hook?token=secret123",
          n8n_enabled: true,
        }),
      })
    );
    expect(patchRes.status).toBe(200);

    const publicRes = await getSettingsRoute(
      new Request("http://localhost/api/settings")
    );
    const publicJson = await publicRes.json();
    expect(publicRes.status).toBe(200);
    expect(publicJson).not.toHaveProperty("n8n_webhook_url");
    expect(publicJson).not.toHaveProperty("n8n_enabled");

    const adminRes = await getSettingsRoute(
      new Request("http://localhost/api/settings", { headers: adminHeaders() })
    );
    const adminJson = await adminRes.json();
    expect(adminJson.n8n_webhook_url).toBe(
      "https://n8n.example.com/hook?token=secret123"
    );
  });

  it("returns 400 on malformed JSON and 409 on duplicate SKU in PATCH (M4)", async () => {
    const badJsonRes = await postLeadsRoute(
      new Request("http://localhost/api/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: "{not-valid-json",
      })
    );
    expect(badJsonRes.status).toBe(400);

    const c1 = await postCatalogRoute(
      new Request("http://localhost/api/catalog", {
        method: "POST",
        headers: adminHeaders(),
        body: JSON.stringify({ sku: "SKU-1", name: "Item 1", base_price: 10 }),
      })
    );
    const c2 = await postCatalogRoute(
      new Request("http://localhost/api/catalog", {
        method: "POST",
        headers: adminHeaders(),
        body: JSON.stringify({ sku: "SKU-2", name: "Item 2", base_price: 20 }),
      })
    );
    expect(c1.status).toBe(201);
    expect(c2.status).toBe(201);
    const item2 = await c2.json();

    const dupPatch = await patchCatalogRoute(
      new Request(`http://localhost/api/catalog/${item2.id}`, {
        method: "PATCH",
        headers: adminHeaders(),
        body: JSON.stringify({ sku: "SKU-1" }),
      }),
      { params: Promise.resolve({ id: String(item2.id) }) }
    );
    expect(dupPatch.status).toBe(409);

    // Public catalog only returns active items
    await patchCatalogRoute(
      new Request(`http://localhost/api/catalog/${item2.id}`, {
        method: "PATCH",
        headers: adminHeaders(),
        body: JSON.stringify({ active: false }),
      }),
      { params: Promise.resolve({ id: String(item2.id) }) }
    );
    const pubCat = await (
      await getCatalogRoute(new Request("http://localhost/api/catalog?all=true"))
    ).json();
    expect(pubCat).toHaveLength(1);
  });

  it("creates unique sequential quote numbers and rolls back atomically on failure (A3)", async () => {
    const itemRes = await postCatalogRoute(
      new Request("http://localhost/api/catalog", {
        method: "POST",
        headers: adminHeaders(),
        body: JSON.stringify({ name: "Servicio", base_price: 100, base_currency: "USD" }),
      })
    );
    const item = await itemRes.json();

    await patchSettingsRoute(
      new Request("http://localhost/api/settings", {
        method: "PATCH",
        headers: adminHeaders(),
        body: JSON.stringify({ exchange_rate_nio_usd: 36.5 }),
      })
    );

    const payload = {
      lead: { name: "Cliente", phone: "50588888888" },
      display_currency: "USD",
      items: [{ catalog_item_id: item.id, quantity: 1 }],
    };

    const q1 = await (
      await postQuotesRoute(
        new Request("http://localhost/api/quotes", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        })
      )
    ).json();
    const q2 = await (
      await postQuotesRoute(
        new Request("http://localhost/api/quotes", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        })
      )
    ).json();

    expect(q1.quote_number).not.toBe(q2.quote_number);
    expect(q1.quote_number).toMatch(/^COT-\d{4}-\d{6}$/);
    expect(q2.quote_number).toMatch(/^COT-\d{4}-\d{6}$/);

    // Force quote_items failure via trigger to prove atomic rollback
    const db = getDb();
    db.exec(`
      CREATE TRIGGER fail_quote_items
      BEFORE INSERT ON quote_items
      BEGIN
        SELECT RAISE(ABORT, 'simulated failure');
      END;
    `);
    const beforeLeads = (db.prepare("SELECT COUNT(*) AS c FROM leads").get() as { c: number }).c;
    const beforeQuotes = (db.prepare("SELECT COUNT(*) AS c FROM quotes").get() as { c: number }).c;

    const failedRes = await postQuotesRoute(
      new Request("http://localhost/api/quotes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      })
    );
    expect(failedRes.status).toBe(500);

    const afterLeads = (db.prepare("SELECT COUNT(*) AS c FROM leads").get() as { c: number }).c;
    const afterQuotes = (db.prepare("SELECT COUNT(*) AS c FROM quotes").get() as { c: number }).c;
    expect(afterLeads).toBe(beforeLeads);
    expect(afterQuotes).toBe(beforeQuotes);
  });

  it("redacts sensitive query parameters from webhook URLs (M3)", () => {
    expect(
      redactWebhookUrl("https://user:pass@n8n.example.com/hook?api_key=abc123")
    ).toBe("https://n8n.example.com/hook?[redacted]");
  });
});
