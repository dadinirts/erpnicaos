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

/**
 * Distribuye un descuento total en centavos enteros proporcionalmente a cada línea,
 * asegurando que sum(lineDiscountCents) === totalDiscountCents exacto (sin pérdida de centavos).
 */
function allocateDiscountCents(
  lineSubtotalCents: number[],
  totalSubtotalCents: number,
  totalDiscountCents: number
): number[] {
  if (totalDiscountCents <= 0 || totalSubtotalCents <= 0) {
    return lineSubtotalCents.map(() => 0);
  }

  const exactShares = lineSubtotalCents.map(
    (cents) => (cents / totalSubtotalCents) * totalDiscountCents
  );
  const floored = exactShares.map((s) => Math.floor(s));
  let remainder =
    totalDiscountCents - floored.reduce((acc, value) => acc + value, 0);

  // Assign remaining cents to the lines with the largest fractional remainder
  const indices = exactShares
    .map((share, idx) => ({ idx, frac: share - Math.floor(share) }))
    .sort((a, b) => b.frac - a.frac || a.idx - b.idx);

  for (let i = 0; i < indices.length && remainder > 0; i++) {
    floored[indices[i].idx] += 1;
    remainder -= 1;
  }

  return floored;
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
    const lineSubtotalCents = Math.round(lineSubtotal * 100);
    return { item, convertedUnit, lineSubtotal, lineSubtotalCents };
  });

  const totalSubtotalCents = lineBases.reduce(
    (sum, entry) => sum + entry.lineSubtotalCents,
    0
  );
  const subtotal = roundMoney(totalSubtotalCents / 100);

  let rawDiscountCents = 0;
  if (discountType === "percent") {
    const pct = Math.min(Math.max(discountValue, 0), 100);
    rawDiscountCents = Math.round(totalSubtotalCents * (pct / 100));
  } else if (discountType === "fixed") {
    rawDiscountCents = Math.round(Math.max(discountValue, 0) * 100);
  }
  const totalDiscountCents = Math.min(rawDiscountCents, totalSubtotalCents);
  const discountAmount = roundMoney(totalDiscountCents / 100);

  const allocatedDiscounts = allocateDiscountCents(
    lineBases.map((b) => b.lineSubtotalCents),
    totalSubtotalCents,
    totalDiscountCents
  );

  let totalIvaCents = 0;
  let totalDisplayCents = 0;

  const computedItems: QuoteItem[] = lineBases.map(
    ({ item, convertedUnit, lineSubtotal, lineSubtotalCents }, idx) => {
      const discountedLineCents = Math.max(
        0,
        lineSubtotalCents - allocatedDiscounts[idx]
      );
      const lineIvaCents = item.taxable
        ? Math.round(discountedLineCents * ivaRate)
        : 0;
      const lineTotalCents = discountedLineCents + lineIvaCents;

      totalIvaCents += lineIvaCents;
      totalDisplayCents += lineTotalCents;

      return {
        catalog_item_id: item.catalog_item_id,
        item_name_snapshot: item.name,
        unit_price: convertedUnit,
        currency: displayCurrency,
        quantity: item.quantity,
        taxable: item.taxable,
        line_subtotal: lineSubtotal,
        line_iva: roundMoney(lineIvaCents / 100),
        line_total: roundMoney(lineTotalCents / 100),
      };
    }
  );

  const ivaAmount = roundMoney(totalIvaCents / 100);
  const totalDisplay = roundMoney(totalDisplayCents / 100);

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

export function formatCurrency(
  amount: number | null,
  currency: Currency
): string {
  if (amount === null) return "Por configurar T/C";
  const formatted = amount.toLocaleString("es-NI", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return currency === "NIO" ? `C$ ${formatted}` : `$ ${formatted} USD`;
}
