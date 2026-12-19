import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
import path from "node:path";
import type { Settings } from "@/types/domain";

const DB_DIR = path.join(process.cwd(), "data");
const DB_PATH = path.join(DB_DIR, "erpnicaos.db");

declare global {
  var __erpnicaosDb: DatabaseSync | undefined;
}

function initSchema(db: DatabaseSync) {
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS settings (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      brand_name TEXT NOT NULL DEFAULT 'ERPNICAOS',
      logo_url TEXT NOT NULL DEFAULT '',
      primary_color TEXT NOT NULL DEFAULT '#0f172a',
      secondary_color TEXT NOT NULL DEFAULT '#2563eb',
      contact_email TEXT NOT NULL DEFAULT '',
      whatsapp_number TEXT NOT NULL DEFAULT '',
      whatsapp_template TEXT NOT NULL DEFAULT '',
      exchange_rate_nio_usd REAL,
      default_iva_rate REAL NOT NULL DEFAULT 0.15,
      n8n_webhook_url TEXT NOT NULL DEFAULT '',
      n8n_enabled INTEGER NOT NULL DEFAULT 0,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS catalog_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      sku TEXT UNIQUE,
      name TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      type TEXT NOT NULL CHECK (type IN ('producto', 'servicio')) DEFAULT 'servicio',
      category TEXT NOT NULL DEFAULT 'General',
      base_price REAL NOT NULL,
      base_currency TEXT NOT NULL CHECK (base_currency IN ('NIO', 'USD')) DEFAULT 'USD',
      taxable INTEGER NOT NULL DEFAULT 1,
      active INTEGER NOT NULL DEFAULT 1,
      image_url TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS leads (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      company TEXT NOT NULL DEFAULT '',
      phone TEXT NOT NULL,
      email TEXT NOT NULL DEFAULT '',
      city TEXT NOT NULL DEFAULT '',
      source TEXT NOT NULL DEFAULT 'landing',
      stage TEXT NOT NULL DEFAULT 'nuevo'
        CHECK (stage IN ('nuevo', 'contactado', 'cotizado', 'negociacion', 'ganado', 'perdido')),
      notes TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS quotes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      quote_number TEXT NOT NULL UNIQUE,
      lead_id INTEGER NOT NULL,
      display_currency TEXT NOT NULL CHECK (display_currency IN ('NIO', 'USD')) DEFAULT 'NIO',
      exchange_rate_used REAL,
      subtotal REAL NOT NULL,
      discount_type TEXT NOT NULL CHECK (discount_type IN ('none', 'percent', 'fixed')) DEFAULT 'none',
      discount_value REAL NOT NULL DEFAULT 0,
      discount_amount REAL NOT NULL DEFAULT 0,
      iva_rate REAL NOT NULL DEFAULT 0.15,
      iva_amount REAL NOT NULL DEFAULT 0,
      total_nio REAL,
      total_usd REAL,
      status TEXT NOT NULL DEFAULT 'borrador',
      created_at TEXT NOT NULL,
      FOREIGN KEY (lead_id) REFERENCES leads(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS quote_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      quote_id INTEGER NOT NULL,
      catalog_item_id INTEGER,
      item_name_snapshot TEXT NOT NULL,
      unit_price REAL NOT NULL,
      currency TEXT NOT NULL CHECK (currency IN ('NIO', 'USD')),
      quantity REAL NOT NULL,
      taxable INTEGER NOT NULL DEFAULT 1,
      line_subtotal REAL NOT NULL,
      line_iva REAL NOT NULL,
      line_total REAL NOT NULL,
      FOREIGN KEY (quote_id) REFERENCES quotes(id) ON DELETE CASCADE,
      FOREIGN KEY (catalog_item_id) REFERENCES catalog_items(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS n8n_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      event TEXT NOT NULL,
      webhook_url TEXT NOT NULL,
      status_code INTEGER,
      ok INTEGER NOT NULL DEFAULT 0,
      error_message TEXT,
      created_at TEXT NOT NULL
    );
  `);

  // Seed singleton settings row with ZERO invented commercial values
  const existing = db.prepare("SELECT id FROM settings WHERE id = 1").get();
  if (!existing) {
    const now = new Date().toISOString();
    db.prepare(`
      INSERT INTO settings (
        id, brand_name, logo_url, primary_color, secondary_color,
        contact_email, whatsapp_number, whatsapp_template,
        exchange_rate_nio_usd, default_iva_rate,
        n8n_webhook_url, n8n_enabled, updated_at
      ) VALUES (1, 'ERPNICAOS', '', '#0f172a', '#2563eb', '', '', '', NULL, 0.15, '', 0, ?)
    `).run(now);
  }
}

export function getDb(): DatabaseSync {
  if (!global.__erpnicaosDb) {
    const targetPath = process.env.ERPNICAOS_DB_PATH || DB_PATH;
    if (targetPath !== ":memory:") {
      const dir = path.dirname(targetPath);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
    }
    const db = new DatabaseSync(targetPath);
    initSchema(db);
    global.__erpnicaosDb = db;
  }
  return global.__erpnicaosDb;
}

export function getSettings(): Settings {
  const db = getDb();
  const row = db.prepare("SELECT * FROM settings WHERE id = 1").get() as Record<
    string,
    unknown
  >;
  return {
    id: Number(row.id),
    brand_name: String(row.brand_name),
    logo_url: String(row.logo_url ?? ""),
    primary_color: String(row.primary_color ?? "#0f172a"),
    secondary_color: String(row.secondary_color ?? "#2563eb"),
    contact_email: String(row.contact_email ?? ""),
    whatsapp_number: String(row.whatsapp_number ?? ""),
    whatsapp_template: String(row.whatsapp_template ?? ""),
    exchange_rate_nio_usd:
      row.exchange_rate_nio_usd === null || row.exchange_rate_nio_usd === undefined
        ? null
        : Number(row.exchange_rate_nio_usd),
    default_iva_rate: Number(row.default_iva_rate ?? 0.15),
    n8n_webhook_url: String(row.n8n_webhook_url ?? ""),
    n8n_enabled: Boolean(row.n8n_enabled),
    updated_at: String(row.updated_at),
  };
}
