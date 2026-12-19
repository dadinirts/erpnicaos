import { z } from "zod";

const finiteNonNegative = (max = 1_000_000_000) =>
  z.number().finite().min(0, "El valor no puede ser negativo").max(max);

const finitePositive = (max = 1_000_000) =>
  z.number().finite().positive("El valor debe ser mayor a 0").max(max);

const optionalEmailSchema = z
  .string()
  .trim()
  .max(180)
  .refine(
    (val) => val === "" || z.string().email().safeParse(val).success,
    "Correo electrónico inválido"
  );

export const currencySchema = z.enum(["NIO", "USD"]);
export const catalogItemTypeSchema = z.enum(["producto", "servicio"]);
export const discountTypeSchema = z.enum(["none", "percent", "fixed"]);
export const leadStageSchema = z.enum([
  "nuevo",
  "contactado",
  "cotizado",
  "negociacion",
  "ganado",
  "perdido",
]);

export const settingsUpdateSchema = z.object({
  brand_name: z.string().trim().min(1).max(120).optional(),
  logo_url: z.string().trim().max(500).optional(),
  primary_color: z.string().trim().max(32).optional(),
  secondary_color: z.string().trim().max(32).optional(),
  contact_email: optionalEmailSchema.optional(),
  whatsapp_number: z
    .string()
    .trim()
    .max(30)
    .refine(
      (val) => val === "" || /^\+?\d{7,15}$/.test(val.replace(/[\s-]/g, "")),
      "Número de WhatsApp inválido (use solo dígitos con código de país, ej. 50588888888)"
    )
    .optional(),
  whatsapp_template: z.string().trim().max(1000).optional(),
  exchange_rate_nio_usd: z
    .number()
    .finite()
    .positive()
    .max(10000)
    .nullable()
    .optional(),
  default_iva_rate: z.number().finite().min(0).max(1).optional(),
  n8n_webhook_url: z
    .string()
    .trim()
    .max(500)
    .refine(
      (val) => val === "" || /^https?:\/\//i.test(val),
      "La URL de webhook n8n debe iniciar con http:// o https://"
    )
    .optional(),
  n8n_enabled: z.boolean().optional(),
});

export const catalogItemCreateSchema = z.object({
  sku: z.string().trim().max(64).nullable().optional(),
  name: z.string().trim().min(1, "El nombre es requerido").max(160),
  description: z.string().trim().max(2000).optional().default(""),
  type: catalogItemTypeSchema.default("servicio"),
  category: z.string().trim().max(100).optional().default("General"),
  base_price: finiteNonNegative(1_000_000_000),
  base_currency: currencySchema.default("USD"),
  taxable: z.boolean().default(true),
  active: z.boolean().default(true),
  image_url: z.string().trim().max(500).optional().default(""),
});

export const catalogItemUpdateSchema = catalogItemCreateSchema.partial();

export const leadCreateSchema = z.object({
  name: z.string().trim().min(1, "El nombre es requerido").max(160),
  company: z.string().trim().max(160).optional().default(""),
  phone: z.string().trim().min(7, "El teléfono/WhatsApp es requerido").max(40),
  email: optionalEmailSchema.optional().default(""),
  city: z.string().trim().max(100).optional().default(""),
  source: z.string().trim().max(80).optional().default("landing"),
  notes: z.string().trim().max(2000).optional().default(""),
});

export const leadUpdateSchema = z.object({
  name: z.string().trim().min(1).max(160).optional(),
  company: z.string().trim().max(160).optional(),
  phone: z.string().trim().min(7).max(40).optional(),
  email: optionalEmailSchema.optional(),
  city: z.string().trim().max(100).optional(),
  stage: leadStageSchema.optional(),
  notes: z.string().trim().max(2000).optional(),
});

export const quoteCreateSchema = z.object({
  lead: leadCreateSchema,
  display_currency: currencySchema.default("NIO"),
  discount_type: discountTypeSchema.default("none"),
  discount_value: finiteNonNegative(1_000_000_000).default(0),
  items: z
    .array(
      z.object({
        catalog_item_id: z.number().int().positive(),
        quantity: finitePositive(100_000),
      })
    )
    .min(1, "Debe incluir al menos un producto o servicio"),
});
