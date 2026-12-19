import type { Currency, DiscountType, QuoteItem } from "@/types/domain";

export interface PricingInputItem {
  catalog_item_id: number | null;
  name: string;
  unit_price: number;
  currency: Currency;
  quantity: number;
  taxable: boolean;
}

export interface CalculateQuoteInput {
  items: PricingInputItem[];
  displayCurrency: Currency;
  exchangeRateNioUsd: number | null;
  ivaRate: number;
  discountType: DiscountType;
  discountValue: number;
}

export interface CalculateQuoteResult {
  items: QuoteItem[];
  subtotal: number;
  discountAmount: number;
  ivaAmount: number;
  totalDisplay: number;
  totalNio: number | null;
  totalUsd: number | null;
}

export function roundMoney(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function convertAmount(
  amount: number,
  from: Currency,
  to: Currency,
  exchangeRateNioUsd: number | null
): number | null {
  if (from === to) return roundMoney(amount);
  if (!exchangeRateNioUsd || exchangeRateNioUsd <= 0) return null;
  if (from === "USD" && to === "NIO") {
    return roundMoney(amount * exchangeRateNioUsd);
  }
  return roundMoney(amount / exchangeRateNioUsd);
}

export function calculateQuoteTotals(
  input: CalculateQuoteInput
): CalculateQuoteResult {
  const {
    items,
    displayCurrency,
    exchangeRateNioUsd,
    ivaRate,
    discountType,
    discountValue,
  } = input;

  if (items.length === 0) {
    return {
      items: [],
      subtotal: 0,
      discountAmount: 0,
      ivaAmount: 0,
      totalDisplay: 0,
      totalNio: displayCurrency === "NIO" ? 0 : exchangeRateNioUsd ? 0 : null,
      totalUsd: displayCurrency === "USD" ? 0 : exchangeRateNioUsd ? 0 : null,
    };
  }

  // Convert every item subtotal into displayCurrency first
  const lineBases = items.map((item) => {
    const convertedUnit = convertAmount(
      item.unit_price,
      item.currency,
      displayCurrency,
      exchangeRateNioUsd
    );
    if (convertedUnit === null) {
      throw new Error(
        `Falta configurar el tipo de cambio NIO/USD para convertir "${item.name}" de ${item.currency} a ${displayCurrency}.`
      );
    }
    const lineSubtotal = roundMoney(convertedUnit * item.quantity);
    return { item, convertedUnit, lineSubtotal };
  });

  const subtotal = roundMoney(
    lineBases.reduce((sum, entry) => sum + entry.lineSubtotal, 0)
  );

  // Compute global discount amount capped at subtotal
  let rawDiscount = 0;
  if (discountType === "percent") {
    const pct = Math.min(Math.max(discountValue, 0), 100);
    rawDiscount = subtotal * (pct / 100);
  } else if (discountType === "fixed") {
    rawDiscount = Math.max(discountValue, 0);
  }
  const discountAmount = roundMoney(Math.min(rawDiscount, subtotal));

  // Distribute discount proportionally to calculate per-item IVA accurately
  const discountRatio = subtotal > 0 ? discountAmount / subtotal : 0;

  let ivaAmount = 0;
  const computedItems: QuoteItem[] = lineBases.map(
    ({ item, convertedUnit, lineSubtotal }) => {
      const discountedLine = Math.max(0, lineSubtotal * (1 - discountRatio));
      const lineIva = item.taxable ? roundMoney(discountedLine * ivaRate) : 0;
      ivaAmount += lineIva;
      const lineTotal = roundMoney(discountedLine + lineIva);

      return {
        catalog_item_id: item.catalog_item_id,
        item_name_snapshot: item.name,
        unit_price: convertedUnit,
        currency: displayCurrency,
        quantity: item.quantity,
        taxable: item.taxable,
        line_subtotal: lineSubtotal,
        line_iva: lineIva,
        line_total: lineTotal,
      };
    }
  );

  ivaAmount = roundMoney(ivaAmount);
  const totalDisplay = roundMoney(subtotal - discountAmount + ivaAmount);

  const totalNio = convertAmount(
    totalDisplay,
    displayCurrency,
    "NIO",
    exchangeRateNioUsd
  );
  const totalUsd = convertAmount(
    totalDisplay,
    displayCurrency,
    "USD",
    exchangeRateNioUsd
  );

  return {
    items: computedItems,
    subtotal,
    discountAmount,
    ivaAmount,
    totalDisplay,
    totalNio,
    totalUsd,
  };
}

export function formatCurrency(amount: number | null, currency: Currency): string {
  if (amount === null) return "Por configurar T/C";
  const formatted = amount.toLocaleString("es-NI", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return currency === "NIO" ? `C$ ${formatted}` : `$ ${formatted} USD`;
}
