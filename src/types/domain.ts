export type Currency = "NIO" | "USD";
export type CatalogItemType = "producto" | "servicio";
export type DiscountType = "none" | "percent" | "fixed";
export type LeadStage =
  | "nuevo"
  | "contactado"
  | "cotizado"
  | "negociacion"
  | "ganado"
  | "perdido";

export interface Settings {
  id: number;
  brand_name: string;
  logo_url: string;
  primary_color: string;
  secondary_color: string;
  contact_email: string;
  whatsapp_number: string;
  whatsapp_template: string;
  exchange_rate_nio_usd: number | null;
  default_iva_rate: number;
  n8n_webhook_url: string;
  n8n_enabled: boolean;
  updated_at: string;
}

export interface CatalogItem {
  id: number;
  sku: string | null;
  name: string;
  description: string;
  type: CatalogItemType;
  category: string;
  base_price: number;
  base_currency: Currency;
  taxable: boolean;
  active: boolean;
  image_url: string;
  created_at: string;
  updated_at: string;
}

export interface Lead {
  id: number;
  name: string;
  company: string;
  phone: string;
  email: string;
  city: string;
  source: string;
  stage: LeadStage;
  notes: string;
  created_at: string;
  updated_at: string;
}

export interface QuoteItem {
  id?: number;
  quote_id?: number;
  catalog_item_id: number | null;
  item_name_snapshot: string;
  unit_price: number;
  currency: Currency;
  quantity: number;
  taxable: boolean;
  line_subtotal: number;
  line_iva: number;
  line_total: number;
}

export interface Quote {
  id: number;
  quote_number: string;
  lead_id: number;
  display_currency: Currency;
  exchange_rate_used: number | null;
  subtotal: number;
  discount_type: DiscountType;
  discount_value: number;
  discount_amount: number;
  iva_rate: number;
  iva_amount: number;
  total_nio: number | null;
  total_usd: number | null;
  status: string;
  created_at: string;
  items?: QuoteItem[];
}
