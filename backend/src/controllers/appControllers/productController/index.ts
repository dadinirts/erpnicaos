import type { Request, Response } from 'express';
import type { AuthenticatedRequest } from '@/types/common';
import { prisma } from '@/config/prisma';
import { extractId, withMongoCompat } from '@/utils/serialize';

const createCRUDController = require('@/controllers/middlewaresControllers/createCRUDController');
const summary = require('./summary');

class ProductValidationError extends Error {}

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

      const categoryId = await validateCategory(body.category ?? body.categoryId);
      const image = validateImage(body.image);
      const description = parseText(body.description, 'Description', 5000);

      const admin = (req as AuthenticatedRequest).admin as { id?: string; _id?: string } | undefined;

      const result = await prisma.product.create({
        data: {
          name,
          sku,
          image,
          description,
          categoryId,
          price,
          salePrice,
          costPrice: toNonNegativeNumber(body.costPrice, 'Cost price'),
          stockQuantity: toNonNegativeNumber(body.stockQuantity, 'Stock quantity'),
          minStock: toNonNegativeNumber(body.minStock, 'Minimum stock'),
          unit: parseText(body.unit, 'Unit', 20) ?? 'pcs',
          taxRate: toNonNegativeNumber(body.taxRate, 'Tax rate'),
          enabled: body.enabled !== undefined ? Boolean(body.enabled) : true,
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

      if (body.image !== undefined) data.image = validateImage(body.image);
      if (body.description !== undefined) data.description = parseText(body.description, 'Description', 5000);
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
        data,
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

  methods.summary = (req: Request, res: Response) => summary(null, req, res);
  return methods;
}

module.exports = modelController();
export {};
