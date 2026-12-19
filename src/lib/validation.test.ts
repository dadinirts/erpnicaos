import { describe, expect, it } from "vitest";
import {
  catalogItemCreateSchema,
  leadCreateSchema,
  quoteCreateSchema,
  settingsUpdateSchema,
} from "./validation";

describe("validation hardening (M2 & B5)", () => {
  it("rejects Infinity in numeric fields", () => {
    expect(
      catalogItemCreateSchema.safeParse({
        name: "Item",
        base_price: Infinity,
      }).success
    ).toBe(false);

    expect(
      settingsUpdateSchema.safeParse({
        exchange_rate_nio_usd: Infinity,
      }).success
    ).toBe(false);

    expect(
      quoteCreateSchema.safeParse({
        lead: { name: "Cliente", phone: "50588888888" },
        discount_value: Infinity,
        items: [{ catalog_item_id: 1, quantity: 1 }],
      }).success
    ).toBe(false);

    expect(
      quoteCreateSchema.safeParse({
        lead: { name: "Cliente", phone: "50588888888" },
        items: [{ catalog_item_id: 1, quantity: Infinity }],
      }).success
    ).toBe(false);
  });

  it("validates email format when provided while allowing empty string (B5)", () => {
    expect(
      leadCreateSchema.safeParse({
        name: "Cliente",
        phone: "50588888888",
        email: "",
      }).success
    ).toBe(true);

    expect(
      leadCreateSchema.safeParse({
        name: "Cliente",
        phone: "50588888888",
        email: "no-es-un-correo",
      }).success
    ).toBe(false);

    expect(
      leadCreateSchema.safeParse({
        name: "Cliente",
        phone: "50588888888",
        email: "cliente@empresa.com",
      }).success
    ).toBe(true);
  });
});
