import { formatCurrency } from "@/lib/pricing";
import type { Quote, QuoteItem, Lead } from "@/types/domain";

export function sanitizeWhatsAppNumber(raw: string): string {
  return raw.replace(/[^\d]/g, "");
}

export function buildWhatsAppQuoteUrl(params: {
  whatsappNumber: string;
  brandName: string;
  lead: Pick<Lead, "name" | "company" | "phone">;
  quote: Pick<
    Quote,
    | "quote_number"
    | "display_currency"
    | "subtotal"
    | "discount_amount"
    | "iva_amount"
    | "total_nio"
    | "total_usd"
  >;
  items: QuoteItem[];
}): string | null {
  const digits = sanitizeWhatsAppNumber(params.whatsappNumber);
  if (digits.length < 7) return null;

  const { brandName, lead, quote, items } = params;
  const lines: string[] = [
    `Hola ${brandName}, solicito seguimiento a mi cotización ${quote.quote_number}:`,
    `• Cliente: ${lead.name}${lead.company ? ` (${lead.company})` : ""}`,
    `• Teléfono: ${lead.phone}`,
    "",
    "Detalle:",
    ...items.map(
      (i) =>
        `- ${i.quantity}x ${i.item_name_snapshot}: ${formatCurrency(i.line_subtotal, i.currency)}`
    ),
    "",
    `Subtotal: ${formatCurrency(quote.subtotal, quote.display_currency)}`,
  ];

  if (quote.discount_amount > 0) {
    lines.push(
      `Descuento: -${formatCurrency(quote.discount_amount, quote.display_currency)}`
    );
  }
  lines.push(`IVA: ${formatCurrency(quote.iva_amount, quote.display_currency)}`);
  if (quote.total_nio !== null) {
    lines.push(`Total NIO: ${formatCurrency(quote.total_nio, "NIO")}`);
  }
  if (quote.total_usd !== null) {
    lines.push(`Total USD: ${formatCurrency(quote.total_usd, "USD")}`);
  }

  return `https://wa.me/${digits}?text=${encodeURIComponent(lines.join("\n"))}`;
}
