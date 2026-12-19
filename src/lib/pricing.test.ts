import { describe, expect, it } from "vitest";
import { calculateQuoteTotals, convertAmount } from "./pricing";

describe("convertAmount", () => {
  it("returns the same amount when source and target currencies match", () => {
    expect(convertAmount(100, "NIO", "NIO", 36.5)).toBe(100);
    expect(convertAmount(100, "USD", "USD", null)).toBe(100);
  });

  it("converts USD to NIO using the provided exchange rate", () => {
    expect(convertAmount(100, "USD", "NIO", 36.5)).toBe(3650);
  });

  it("converts NIO to USD using the provided exchange rate rounded to 2 decimals", () => {
    expect(convertAmount(3650, "NIO", "USD", 36.5)).toBe(100);
  });

  it("returns null when converting across currencies without a valid exchange rate", () => {
    expect(convertAmount(100, "USD", "NIO", null)).toBeNull();
    expect(convertAmount(100, "NIO", "USD", 0)).toBeNull();
  });
});

describe("calculateQuoteTotals", () => {
  it("calculates subtotal, per-item IVA 15%, and dual totals NIO/USD", () => {
    const result = calculateQuoteTotals({
      items: [
        {
          catalog_item_id: 1,
          name: "Servicio A",
          unit_price: 100,
          currency: "USD",
          quantity: 2,
          taxable: true,
        },
        {
          catalog_item_id: 2,
          name: "Producto B exento",
          unit_price: 50,
          currency: "USD",
          quantity: 1,
          taxable: false,
        },
      ],
      displayCurrency: "USD",
      exchangeRateNioUsd: 36.5,
      ivaRate: 0.15,
      discountType: "none",
      discountValue: 0,
    });

    expect(result.subtotal).toBe(250);
    expect(result.discountAmount).toBe(0);
    // Only Servicio A (200) is taxable at 15% => 30
    expect(result.ivaAmount).toBe(30);
    expect(result.totalDisplay).toBe(280);
    expect(result.totalUsd).toBe(280);
    expect(result.totalNio).toBe(10220);
  });

  it("applies percentage discount proportionally before IVA calculation", () => {
    const result = calculateQuoteTotals({
      items: [
        {
          catalog_item_id: 1,
          name: "Servicio A",
          unit_price: 1000,
          currency: "NIO",
          quantity: 1,
          taxable: true,
        },
      ],
      displayCurrency: "NIO",
      exchangeRateNioUsd: 40,
      ivaRate: 0.15,
      discountType: "percent",
      discountValue: 10,
    });

    // Subtotal 1000 - 10% (100) = 900 taxable base; IVA 15% = 135; Total = 1035
    expect(result.subtotal).toBe(1000);
    expect(result.discountAmount).toBe(100);
    expect(result.ivaAmount).toBe(135);
    expect(result.totalNio).toBe(1035);
    expect(result.totalUsd).toBe(25.88);
  });

  it("caps fixed discount at subtotal and handles zero exchange rate gracefully", () => {
    const result = calculateQuoteTotals({
      items: [
        {
          catalog_item_id: 1,
          name: "Servicio A",
          unit_price: 500,
          currency: "NIO",
          quantity: 1,
          taxable: true,
        },
      ],
      displayCurrency: "NIO",
      exchangeRateNioUsd: null,
      ivaRate: 0.15,
      discountType: "fixed",
      discountValue: 999,
    });

    expect(result.subtotal).toBe(500);
    expect(result.discountAmount).toBe(500);
    expect(result.ivaAmount).toBe(0);
    expect(result.totalNio).toBe(0);
    expect(result.totalUsd).toBeNull();
  });

  it("throws when cross-currency items are present without an exchange rate", () => {
    expect(() =>
      calculateQuoteTotals({
        items: [
          {
            catalog_item_id: 1,
            name: "Servicio USD",
            unit_price: 100,
            currency: "USD",
            quantity: 1,
            taxable: true,
          },
        ],
        displayCurrency: "NIO",
        exchangeRateNioUsd: null,
        ivaRate: 0.15,
        discountType: "none",
        discountValue: 0,
      })
    ).toThrow(/tipo de cambio/i);
  });

  it("maintains exact sum(line_total) === totalDisplay invariant on odd splits (M1)", () => {
    const result = calculateQuoteTotals({
      items: [
        { catalog_item_id: 1, name: "Item 1", unit_price: 1, currency: "USD", quantity: 1, taxable: true },
        { catalog_item_id: 2, name: "Item 2", unit_price: 1, currency: "USD", quantity: 1, taxable: true },
        { catalog_item_id: 3, name: "Item 3", unit_price: 1, currency: "USD", quantity: 1, taxable: true },
      ],
      displayCurrency: "USD",
      exchangeRateNioUsd: 36.5,
      ivaRate: 0.15,
      discountType: "fixed",
      discountValue: 1,
    });

    const sumLineTotals = Math.round(
      result.items.reduce((acc, i) => acc + i.line_total, 0) * 100
    ) / 100;
    const sumLineIva = Math.round(
      result.items.reduce((acc, i) => acc + i.line_iva, 0) * 100
    ) / 100;

    expect(result.subtotal).toBe(3);
    expect(result.discountAmount).toBe(1);
    expect(sumLineIva).toBe(result.ivaAmount);
    expect(sumLineTotals).toBe(result.totalDisplay);
  });
});
