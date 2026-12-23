import crypto from 'node:crypto';
import type { Request, Response } from 'express';
import type { AuthenticatedRequest } from '@/types/common';
import { prisma } from '@/config/prisma';
import { extractId, withMongoCompat } from '@/utils/serialize';

const createCRUDController = require('@/controllers/middlewaresControllers/createCRUDController');
const stockService = require('@/services/stockService');
const summary = require('./summary');

class ProductValidationError extends Error {}

const VALID_PRODUCT_STATUSES = new Set(['published', 'draft', 'archived']);

function fail(res: Response, message: string, status = 400) {
  return res.status(status).json({ success: false, result: null, message });
}

function toNonNegativeNumber(value: unknown, field: string, defaultValue = 0): number {
  if (value === undefined || value === null || value === '') return defaultValue;
  const num = Number(value);
  if (!Number.isFinite(num) || num < 0) {
    throw new ProductValidationError(`${field} must be a non-negative number`);
  }
  return num;
}

function parseSalePrice(value: unknown): number | null {
  if (value === undefined || value === null || value === '') return null;
  const num = Number(value);
  if (!Number.isFinite(num) || num < 0) {
    throw new ProductValidationError('Sale price must be a non-negative number');
  }
  return num === 0 ? null : num;
}

function validatePrices(regularPrice: number, salePrice: number | null) {
  if (salePrice !== null && salePrice >= regularPrice) {
    throw new ProductValidationError('Sale price must be lower than the regular price');
  }
}

function validateImage(value: unknown): string | null {
  if (value === undefined || value === null) return null;
  const raw = String(value).trim();
  if (!raw) return null;
  if (raw.length > 1000) throw new ProductValidationError('Image URL is too long');
  if (raw.startsWith('/public/')) return raw;
  let parsed: URL;
  try {
    parsed = new URL(raw);
  } catch {
    throw new ProductValidationError('Image must be an http(s) URL or a /public/ path');
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new ProductValidationError('Image URL must use http or https');
  }
  return raw;
}

function parseTags(value: unknown): string[] {
  if (Array.isArray(value)) {
    return Array.from(
      new Set(value.map((t) => String(t).trim()).filter((t) => t.length > 0 && t.length <= 60))
    ).slice(0, 30);
  }
  if (typeof value === 'string') {
    return Array.from(
      new Set(value.split(',').map((t) => t.trim()).filter((t) => t.length > 0 && t.length <= 60))
    ).slice(0, 30);
  }
  return [];
}

function parseGallery(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const urls: string[] = [];
  for (const item of value.slice(0, 12)) {
    const clean = validateImage(item);
    if (clean) urls.push(clean);
  }
  return urls;
}

function parseAttributes(value: unknown): Array<{ name: string; values: string[] }> {
  if (!Array.isArray(value)) return [];
  return value
    .slice(0, 20)
    .map((entry: any) => ({
      name: String(entry?.name ?? '').trim().slice(0, 80),
      values: Array.isArray(entry?.values)
        ? entry.values.map((v: any) => String(v).trim()).filter(Boolean).slice(0, 30)
        : String(entry?.values ?? '')
            .split(',')
            .map((v) => v.trim())
            .filter(Boolean)
            .slice(0, 30),
    }))
    .filter((a) => a.name.length > 0);
}

function parseDimensions(value: unknown): { length?: number; width?: number; height?: number } | null {
  if (!value || typeof value !== 'object') return null;
  const d = value as Record<string, unknown>;
  const out: { length?: number; width?: number; height?: number } = {};
  for (const key of ['length', 'width', 'height'] as const) {
    if (d[key] !== undefined && d[key] !== null && d[key] !== '') {
      const n = Number(d[key]);
      if (Number.isFinite(n) && n >= 0) out[key] = n;
    }
  }
  return Object.keys(out).length > 0 ? out : null;
}

async function validateCategory(categoryValue: unknown): Promise<string | null> {
  const categoryId = extractId(categoryValue);
  if (!categoryId) return null;
  const category = await prisma.productCategory.findFirst({
    where: { id: categoryId, removed: false },
    select: { id: true },
  });
  if (!category) throw new ProductValidationError('Selected category does not exist');
  return category.id;
}

async function assertUniqueSku(sku: string | null, excludeId?: string) {
  if (!sku) return;
  const existing = await prisma.product.findFirst({
    where: {
      removed: false,
      sku: { equals: sku, mode: 'insensitive' },
      ...(excludeId ? { NOT: { id: excludeId } } : {}),
    },
    select: { id: true },
  });
  if (existing) throw new ProductValidationError(`SKU "${sku}" is already in use by another product`);
}

function parseSku(value: unknown): string | null {
  if (value === undefined || value === null) return null;
  const sku = String(value).trim();
  if (!sku) return null;
  if (sku.length > 100) throw new ProductValidationError('SKU is too long (max 100 characters)');
  return sku;
}

function parseText(value: unknown, field: string, maxLength: number): string | null {
  if (value === undefined || value === null) return null;
  const text = String(value).trim();
  if (!text) return null;
  if (text.length > maxLength) throw new ProductValidationError(`${field} is too long`);
  return text;
}

function modelController() {
  const methods = createCRUDController('Product');

  methods.create = async (req: Request, res: Response) => {
    try {
      const body = req.body || {};
      const name = String(body.name ?? '').trim();
      if (!name) return fail(res, 'Product name is required');
      if (name.length > 200) return fail(res, 'Product name is too long (max 200 characters)');

      const sku = parseSku(body.sku);
      await assertUniqueSku(sku);

      const price = toNonNegativeNumber(body.price, 'Regular price');
      const salePrice = parseSalePrice(body.salePrice);
      validatePrices(price, salePrice);

      const status = body.status && VALID_PRODUCT_STATUSES.has(String(body.status))
        ? String(body.status)
        : 'published';

      const categoryId = await validateCategory(body.category ?? body.categoryId);
      const image = validateImage(body.image);
      const gallery = parseGallery(body.gallery);
      const shortDescription = parseText(body.shortDescription, 'Short description', 500);
      const description = parseText(body.description, 'Description', 5000);
      const barcode = parseText(body.barcode, 'Barcode', 100);
      const tags = parseTags(body.tags);
      const attributes = parseAttributes(body.attributes);
      const weight =
        body.weight !== undefined && body.weight !== null && body.weight !== ''
          ? toNonNegativeNumber(body.weight, 'Weight')
          : null;
      const dimensions = parseDimensions(body.dimensions);

      const admin = (req as AuthenticatedRequest).admin as { id?: string; _id?: string } | undefined;

      const result = await prisma.product.create({
        data: {
          name,
          sku,
          barcode,
          image,
          gallery: gallery as any,
          shortDescription,
          description,
          tags,
          attributes: attributes as any,
          weight,
          dimensions: (dimensions ?? undefined) as any,
          featured: Boolean(body.featured),
          status,
          categoryId,
          price,
          salePrice,
          costPrice: toNonNegativeNumber(body.costPrice, 'Cost price'),
          stockQuantity: toNonNegativeNumber(body.stockQuantity, 'Stock quantity'),
          minStock: toNonNegativeNumber(body.minStock, 'Minimum stock'),
          unit: parseText(body.unit, 'Unit', 20) ?? 'pcs',
          taxRate: toNonNegativeNumber(body.taxRate, 'Tax rate'),
          enabled: body.enabled !== undefined ? Boolean(body.enabled) : status !== 'archived',
          trackStock: body.trackStock !== undefined ? Boolean(body.trackStock) : true,
          allowBackorder: body.allowBackorder !== undefined ? Boolean(body.allowBackorder) : false,
          station: parseText(body.station, 'Station', 50) ?? 'kitchen',
          prepTime: toNonNegativeNumber(body.prepTime, 'Prep time'),
          modifierGroups: Array.isArray(body.modifierGroups) ? body.modifierGroups : [],
          createdById: admin?.id || admin?._id || null,
        },
        include: { category: true },
      });

      return res.status(200).json({
        success: true,
        result: withMongoCompat(result),
        message: 'Product created successfully',
      });
    } catch (error: unknown) {
      if (error instanceof ProductValidationError) return fail(res, error.message);
      throw error;
    }
  };

  methods.update = async (req: Request, res: Response) => {
    try {
      const productId = String(req.params.id);
      const existing = await prisma.product.findFirst({
        where: { id: productId, removed: false },
      });
      if (!existing) return fail(res, 'No document found', 404);

      const body = req.body || {};
      const data: Record<string, unknown> = {};

      if (body.name !== undefined) {
        const name = String(body.name ?? '').trim();
        if (!name) return fail(res, 'Product name is required');
        if (name.length > 200) return fail(res, 'Product name is too long (max 200 characters)');
        data.name = name;
      }

      if (body.sku !== undefined) {
        const sku = parseSku(body.sku);
        await assertUniqueSku(sku, productId);
        data.sku = sku;
      }

      const nextPrice = body.price !== undefined ? toNonNegativeNumber(body.price, 'Regular price') : existing.price;
      const nextSalePrice =
        body.salePrice !== undefined ? parseSalePrice(body.salePrice) : existing.salePrice ?? null;
      validatePrices(Number(nextPrice), nextSalePrice);
      if (body.price !== undefined) data.price = Number(nextPrice);
      if (body.salePrice !== undefined || existing.salePrice !== null) data.salePrice = nextSalePrice;

      if (body.barcode !== undefined) data.barcode = parseText(body.barcode, 'Barcode', 100);
      if (body.image !== undefined) data.image = validateImage(body.image);
      if (body.gallery !== undefined) data.gallery = parseGallery(body.gallery);
      if (body.shortDescription !== undefined) {
        data.shortDescription = parseText(body.shortDescription, 'Short description', 500);
      }
      if (body.description !== undefined) data.description = parseText(body.description, 'Description', 5000);
      if (body.tags !== undefined) data.tags = parseTags(body.tags);
      if (body.attributes !== undefined) data.attributes = parseAttributes(body.attributes);
      if (body.weight !== undefined) {
        data.weight = body.weight === null || body.weight === '' ? null : toNonNegativeNumber(body.weight, 'Weight');
      }
      if (body.dimensions !== undefined) data.dimensions = parseDimensions(body.dimensions);
      if (body.featured !== undefined) data.featured = Boolean(body.featured);
      if (body.status !== undefined && VALID_PRODUCT_STATUSES.has(String(body.status))) {
        data.status = String(body.status);
      }
      if (body.category !== undefined || body.categoryId !== undefined) {
        data.categoryId = await validateCategory(body.category ?? body.categoryId);
      }
      if (body.costPrice !== undefined) data.costPrice = toNonNegativeNumber(body.costPrice, 'Cost price');
      if (body.stockQuantity !== undefined) {
        data.stockQuantity = toNonNegativeNumber(body.stockQuantity, 'Stock quantity');
      }
      if (body.minStock !== undefined) data.minStock = toNonNegativeNumber(body.minStock, 'Minimum stock');
      if (body.unit !== undefined) data.unit = parseText(body.unit, 'Unit', 20) ?? 'pcs';
      if (body.taxRate !== undefined) data.taxRate = toNonNegativeNumber(body.taxRate, 'Tax rate');
      if (body.enabled !== undefined) data.enabled = Boolean(body.enabled);
      if (body.trackStock !== undefined) data.trackStock = Boolean(body.trackStock);
      if (body.allowBackorder !== undefined) data.allowBackorder = Boolean(body.allowBackorder);
      if (body.station !== undefined) data.station = parseText(body.station, 'Station', 50) ?? 'kitchen';
      if (body.prepTime !== undefined) data.prepTime = toNonNegativeNumber(body.prepTime, 'Prep time');
      if (body.modifierGroups !== undefined) {
        data.modifierGroups = Array.isArray(body.modifierGroups) ? body.modifierGroups : [];
      }

      const result = await prisma.product.update({
        where: { id: productId },
        data: data as any,
        include: { category: true },
      });

      return res.status(200).json({
        success: true,
        result: withMongoCompat(result),
        message: 'Product updated successfully',
      });
    } catch (error: unknown) {
      if (error instanceof ProductValidationError) return fail(res, error.message);
      throw error;
    }
  };

  methods.duplicate = async (req: Request, res: Response) => {
    const productId = String(req.params.id);
    const source = await prisma.product.findFirst({
      where: { id: productId, removed: false },
    });
    if (!source) return fail(res, 'Product not found', 404);

    const admin = (req as AuthenticatedRequest).admin as { id?: string; _id?: string } | undefined;
    const suffix = crypto.randomBytes(2).toString('hex').toUpperCase();
    const copySku = source.sku ? `${source.sku}-COPY-${suffix}` : null;

    const duplicated = await prisma.product.create({
      data: {
        name: `${source.name} (Copia)`,
        sku: copySku,
        barcode: null,
        image: source.image,
        gallery: (source.gallery ?? []) as any,
        shortDescription: source.shortDescription,
        description: source.description,
        tags: source.tags,
        attributes: (source.attributes ?? []) as any,
        weight: source.weight,
        dimensions: (source.dimensions ?? undefined) as any,
        featured: false,
        status: 'draft',
        enabled: true,
        categoryId: source.categoryId,
        price: source.price,
        salePrice: source.salePrice,
        costPrice: source.costPrice,
        stockQuantity: 0,
        reservedQuantity: 0,
        minStock: source.minStock,
        unit: source.unit,
        taxRate: source.taxRate,
        trackStock: source.trackStock,
        allowBackorder: source.allowBackorder,
        station: source.station,
        prepTime: source.prepTime,
        modifierGroups: (source.modifierGroups ?? []) as any,
        createdById: admin?.id || admin?._id || source.createdById,
      },
      include: { category: true },
    });

    return res.status(200).json({
      success: true,
      result: withMongoCompat(duplicated),
      message: 'Product duplicated as draft.',
    });
  };

  methods.quickStock = async (req: Request, res: Response) => {
    const productId = String(req.params.id);
    const { mode = 'in', quantity, unitCost, notes, reference } = req.body || {};
    const qty = Number(quantity);

    if (!['in', 'out', 'set'].includes(mode)) {
      return fail(res, 'mode must be in, out, or set');
    }
    if (!Number.isFinite(qty) || qty < 0 || (mode !== 'set' && qty === 0)) {
      return fail(res, 'Invalid quantity');
    }

    const product = await prisma.product.findFirst({
      where: { id: productId, removed: false },
    });
    if (!product) return fail(res, 'Product not found', 404);

    const admin = (req as AuthenticatedRequest).admin as { id?: string; _id?: string } | undefined;
    const createdBy = admin?.id || admin?._id || undefined;

    if (mode === 'set') {
      const delta = qty - (product.stockQuantity || 0);
      if (delta === 0) {
        return res.status(200).json({
          success: true,
          result: { product: withMongoCompat(product) },
          message: 'Stock already matches target quantity.',
        });
      }
      const adjType = delta > 0 ? 'in' : 'out';
      const result = await stockService.adjustStock({
        productId,
        type: adjType,
        quantity: Math.abs(delta),
        notes: notes || `Physical count adjustment (${product.stockQuantity} -> ${qty})`,
        reference: reference || 'physical-count',
        referenceModel: 'InventoryCount',
        unitCost: unitCost !== undefined ? Number(unitCost) : undefined,
        createdBy,
      });
      return res.status(200).json({
        success: true,
        result: withMongoCompat(result),
        message: `Stock updated to ${qty}.`,
      });
    }

    try {
      const result = await stockService.adjustStock({
        productId,
        type: mode,
        quantity: qty,
        notes: notes || `Quick stock ${mode}`,
        reference: reference || 'quick-stock',
        referenceModel: 'QuickStock',
        unitCost: unitCost !== undefined ? Number(unitCost) : undefined,
        createdBy,
      });
      return res.status(200).json({
        success: true,
        result: withMongoCompat(result),
        message: 'Stock adjusted successfully.',
      });
    } catch (error: unknown) {
      return fail(res, (error as Error)?.message || 'Stock adjustment failed.');
    }
  };

  methods.bulkImport = async (req: Request, res: Response) => {
    const items = Array.isArray(req.body?.items) ? req.body.items : [];
    if (items.length === 0) return fail(res, 'No items provided for import.');
    if (items.length > 500) return fail(res, 'Maximum 500 items per import batch.');

    const admin = (req as AuthenticatedRequest).admin as { id?: string; _id?: string } | undefined;
    const createdById = admin?.id || admin?._id || null;

    let created = 0;
    let updated = 0;
    const errors: Array<{ row: number; message: string }> = [];

    for (let i = 0; i < items.length; i++) {
      const row = items[i] || {};
      try {
        const name = String(row.name ?? '').trim();
        if (!name) throw new ProductValidationError('Name is required');

        const sku = parseSku(row.sku);
        const price = toNonNegativeNumber(row.price, 'Price', 0);
        const salePrice = parseSalePrice(row.salePrice);
        validatePrices(price, salePrice);

        let categoryId: string | null = null;
        const catName = String(row.category ?? '').trim();
        if (catName) {
          let cat = await prisma.productCategory.findFirst({
            where: { removed: false, name: { equals: catName, mode: 'insensitive' } },
          });
          if (!cat) {
            cat = await prisma.productCategory.create({
              data: { name: catName, createdById },
            });
          }
          categoryId = cat.id;
        }

        const dataPayload = {
          name,
          sku,
          barcode: parseText(row.barcode, 'Barcode', 100),
          shortDescription: parseText(row.shortDescription, 'Short description', 500),
          description: parseText(row.description, 'Description', 5000),
          tags: parseTags(row.tags),
          categoryId,
          price,
          salePrice,
          costPrice: toNonNegativeNumber(row.costPrice, 'Cost price', 0),
          stockQuantity: toNonNegativeNumber(row.stockQuantity, 'Stock', 0),
          minStock: toNonNegativeNumber(row.minStock, 'Min stock', 0),
          unit: parseText(row.unit, 'Unit', 20) ?? 'pcs',
          taxRate: toNonNegativeNumber(row.taxRate, 'Tax rate', 0),
          status: VALID_PRODUCT_STATUSES.has(String(row.status)) ? String(row.status) : 'published',
          enabled: true,
        };

        if (sku) {
          const existing = await prisma.product.findFirst({
            where: { removed: false, sku: { equals: sku, mode: 'insensitive' } },
          });
          if (existing) {
            await prisma.product.update({ where: { id: existing.id }, data: dataPayload });
            updated++;
            continue;
          }
        }

        await prisma.product.create({
          data: { ...dataPayload, createdById },
        });
        created++;
      } catch (err: unknown) {
        errors.push({ row: i + 1, message: (err as Error)?.message || 'Invalid row' });
      }
    }

    return res.status(200).json({
      success: true,
      result: { created, updated, errors },
      message: `Import complete: ${created} created, ${updated} updated, ${errors.length} errors.`,
    });
  };

  methods.summary = (req: Request, res: Response) => summary(null, req, res);
  return methods;
}

module.exports = modelController();
export {};
