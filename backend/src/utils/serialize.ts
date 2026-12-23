/**
 * Central compatibility serializer between Prisma/PostgreSQL (`id`, `*Id` FKs)
 * and the React/Redux frontend (`_id`, autopopulated relations).
 */

export function extractId(value: unknown): string | null {
  if (typeof value === 'string') {
    const trimmed = value.trim();
    return trimmed.length > 0 ? trimmed : null;
  }
  if (value && typeof value === 'object') {
    const obj = value as Record<string, unknown>;
    if (typeof obj._id === 'string' && obj._id.trim()) return obj._id.trim();
    if (typeof obj.id === 'string' && obj.id.trim()) return obj.id.trim();
  }
  return null;
}

export function getEffectivePrice(product: { price?: unknown; salePrice?: unknown }): number {
  const regular = Number(product?.price) || 0;
  const rawSale = product?.salePrice;
  if (rawSale === null || rawSale === undefined || rawSale === '') return regular;
  const sale = Number(rawSale);
  if (Number.isFinite(sale) && sale > 0 && sale < regular) return sale;
  return regular;
}

/**
 * Recursively adds `_id` matching `id` on record objects and computes
 * `availableQuantity` on Product-like records so the frontend works unchanged.
 */
export function withMongoCompat<T>(data: T): T {
  if (data === null || data === undefined) return data;
  if (data instanceof Date) return data;
  if (Array.isArray(data)) {
    return data.map((item) => withMongoCompat(item)) as unknown as T;
  }
  if (typeof data !== 'object') return data;

  const src = data as Record<string, unknown>;
  const out: Record<string, unknown> = {};

  for (const [key, val] of Object.entries(src)) {
    if (val instanceof Date) {
      out[key] = val;
    } else if (Array.isArray(val) || (val && typeof val === 'object')) {
      out[key] = withMongoCompat(val);
    } else {
      out[key] = val;
    }
  }

  if (typeof src.id === 'string' && out._id === undefined) {
    out._id = src.id;
  }

  // Replicate Product virtual `availableQuantity`
  if (
    typeof src.stockQuantity === 'number' &&
    typeof src.reservedQuantity === 'number' &&
    out.availableQuantity === undefined
  ) {
    out.availableQuantity = src.stockQuantity - src.reservedQuantity;
  }

  // Product pricing virtuals: regular `price` + optional `salePrice`
  if (typeof src.price === 'number' && src.salePrice !== undefined && out.effectivePrice === undefined) {
    const effectivePrice = getEffectivePrice({ price: src.price, salePrice: src.salePrice });
    out.effectivePrice = effectivePrice;
    out.onSale = effectivePrice < src.price;
  }

  return out as T;
}

/**
 * Strips Mongo-only / immutable keys and maps relation fields (e.g. `client` -> `clientId`)
 * so incoming frontend payloads map cleanly onto Prisma `data`.
 */
export function normalizePayload(
  raw: Record<string, unknown>,
  relationMap: Record<string, string> = {},
  allowedFields?: Set<string>
): Record<string, unknown> {
  const result: Record<string, unknown> = {};
  if (!raw || typeof raw !== 'object') return result;

  for (const [key, value] of Object.entries(raw)) {
    if (key === '_id' || key === '__v' || key === 'id' || key === 'availableQuantity') {
      continue;
    }

    if (relationMap[key]) {
      const fkField = relationMap[key];
      if (value === null || value === '') {
        result[fkField] = null;
      } else {
        const extracted = extractId(value);
        if (extracted) {
          result[fkField] = extracted;
        }
      }
      continue;
    }

    if (allowedFields && !allowedFields.has(key)) {
      continue;
    }

    if (value !== undefined) {
      result[key] = value;
    }
  }

  return result;
}

export function normalizeLineItems(
  items: unknown
): Array<{
  productId: string | null;
  productSnapshot: Record<string, unknown> | null;
  itemName: string;
  description: string | null;
  quantity: number;
  price: number;
  total: number;
}> {
  if (!Array.isArray(items)) return [];
  return items.map((entry) => {
    const item = (entry || {}) as Record<string, unknown>;
    const productId = extractId(item.product ?? item.productId);
    const qty = Number(item.quantity ?? 1);
    const price = Number(item.price ?? 0);
    const total =
      item.total !== undefined && Number.isFinite(Number(item.total))
        ? Number(item.total)
        : qty * price;
    return {
      productId,
      productSnapshot:
        item.productSnapshot && typeof item.productSnapshot === 'object'
          ? (item.productSnapshot as Record<string, unknown>)
          : null,
      itemName: String(item.itemName ?? ''),
      description: item.description ? String(item.description) : null,
      quantity: Number.isFinite(qty) ? qty : 1,
      price: Number.isFinite(price) ? price : 0,
      total: Number.isFinite(total) ? total : 0,
    };
  });
}
