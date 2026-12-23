import type { Request, Response } from 'express';
import type { AuthenticatedRequest } from '@/types/common';
import { prisma } from '@/config/prisma';
import { extractId, withMongoCompat } from '@/utils/serialize';

const createCRUDController = require('@/controllers/middlewaresControllers/createCRUDController');
const stockService = require('@/services/stockService');

function modelController() {
  const methods = createCRUDController('InventoryStock');

  methods.create = async (req: Request, res: Response) => {
    const { product, type, quantity, reference, referenceModel, notes, unitCost } = req.body || {};
    const productId = extractId(product);

    if (!productId) {
      return res.status(400).json({
        success: false,
        result: null,
        message: 'Product is required',
      });
    }

    try {
      const admin = (req as AuthenticatedRequest).admin as { id?: string; _id?: string } | undefined;
      const result = await stockService.adjustStock({
        productId,
        type,
        quantity: Number(quantity),
        reference,
        referenceModel,
        notes,
        createdBy: admin?.id || admin?._id || undefined,
        unitCost: unitCost !== undefined ? Number(unitCost) : undefined,
      });

      return res.status(200).json({
        success: true,
        result: withMongoCompat(result),
        message: 'Inventory stock adjusted successfully',
      });
    } catch (error: unknown) {
      const err = error as { code?: string; message?: string };
      if (
        ['INSUFFICIENT_STOCK', 'PRODUCT_NOT_FOUND', 'INVALID_TYPE', 'INVALID_QUANTITY'].includes(
          err?.code || ''
        )
      ) {
        return res.status(400).json({
          success: false,
          result: null,
          message: err?.message,
        });
      }
      return res.status(500).json({
        success: false,
        result: null,
        message: err?.message || 'Failed to adjust inventory stock',
      });
    }
  };

  methods.list = async (req: Request, res: Response) => {
    const query = req.query as Record<string, string | undefined>;
    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.max(1, parseInt(query.items ?? '10', 10) || 10);
    const skip = (page - 1) * limit;

    const sortDir = String(query.sortValue) === '1' ? 'asc' : 'desc';
    const sortBy = ['created', 'quantity', 'type', 'unitCost', 'costTotal'].includes(
      query.sortBy || ''
    )
      ? String(query.sortBy)
      : 'created';

    const where: Record<string, any> = { removed: false };
    if (query.filter && query.equal !== undefined) {
      const key = query.filter === 'product' ? 'productId' : query.filter;
      if (['productId', 'type', 'reference', 'referenceModel'].includes(key)) {
        where[key] = query.equal;
      }
    }

    const q = String(query.q ?? '').trim();
    if (q) {
      const fieldsArray = query.fields ? query.fields.split(',').map((s) => s.trim()) : [];
      const orConditions: Array<Record<string, any>> = [];
      for (const field of fieldsArray) {
        if (field === 'product.name') {
          orConditions.push({ product: { name: { contains: q, mode: 'insensitive' } } });
        } else if (field === 'product.sku') {
          orConditions.push({ product: { sku: { contains: q, mode: 'insensitive' } } });
        } else if (['reference', 'referenceModel', 'notes', 'type'].includes(field)) {
          orConditions.push({ [field]: { contains: q, mode: 'insensitive' } });
        }
      }
      if (orConditions.length === 0) {
        orConditions.push(
          { product: { name: { contains: q, mode: 'insensitive' } } },
          { product: { sku: { contains: q, mode: 'insensitive' } } },
          { reference: { contains: q, mode: 'insensitive' } },
          { notes: { contains: q, mode: 'insensitive' } }
        );
      }
      where.OR = orConditions;
    }

    const [rows, count] = await Promise.all([
      prisma.inventoryStock.findMany({
        where,
        skip,
        take: limit,
        orderBy: { [sortBy]: sortDir },
        include: { product: true },
      }),
      prisma.inventoryStock.count({ where }),
    ]);

    const pages = Math.ceil(count / limit);
    const pagination = { page, pages, count };

    if (count > 0) {
      return res.status(200).json({
        success: true,
        result: withMongoCompat(rows),
        pagination,
        message: 'Successfully found all documents',
      });
    }

    return res.status(203).json({
      success: true,
      result: [],
      pagination,
      message: 'Collection is Empty',
    });
  };

  methods.search = async (req: Request, res: Response) => {
    const q = String(req.query.q ?? '').trim();
    if (!q) {
      return res.status(202).json({
        success: false,
        result: [],
        message: 'No document found by this request',
      });
    }

    const rows = await prisma.inventoryStock.findMany({
      where: {
        removed: false,
        OR: [
          { product: { name: { contains: q, mode: 'insensitive' } } },
          { product: { sku: { contains: q, mode: 'insensitive' } } },
          { reference: { contains: q, mode: 'insensitive' } },
          { notes: { contains: q, mode: 'insensitive' } },
        ],
      },
      take: 20,
      include: { product: true },
    });

    if (rows.length >= 1) {
      return res.status(200).json({
        success: true,
        result: withMongoCompat(rows),
        message: 'Successfully found all documents',
      });
    }

    return res.status(202).json({
      success: false,
      result: [],
      message: 'No document found by this request',
    });
  };

  methods.overview = async (_req: Request, res: Response) => {
    const products = await prisma.product.findMany({
      where: { removed: false },
      include: { category: true },
      orderBy: { name: 'asc' },
    });

    let totalCostValue = 0;
    let totalRetailValue = 0;
    let lowStockCount = 0;
    let outOfStockCount = 0;

    const items = products.map((p) => {
      const available = (p.stockQuantity || 0) - (p.reservedQuantity || 0);
      const stockValueCost = Math.max(0, p.stockQuantity || 0) * (p.costPrice || 0);
      const effectivePrice = p.salePrice && p.salePrice > 0 ? p.salePrice : p.price || 0;
      const stockValueRetail = Math.max(0, p.stockQuantity || 0) * effectivePrice;
      totalCostValue += stockValueCost;
      totalRetailValue += stockValueRetail;

      let stockStatus: 'ok' | 'low' | 'out' = 'ok';
      if (p.trackStock) {
        if (available <= 0) {
          stockStatus = 'out';
          outOfStockCount++;
        } else if (available <= (p.minStock || 0)) {
          stockStatus = 'low';
          lowStockCount++;
        }
      }

      return {
        ...withMongoCompat(p),
        availableQuantity: available,
        stockValueCost,
        stockValueRetail,
        stockStatus,
      };
    });

    const potentialProfit = Math.max(0, totalRetailValue - totalCostValue);
    const marginPercent =
      totalRetailValue > 0 ? Math.round((potentialProfit / totalRetailValue) * 1000) / 10 : 0;

    return res.status(200).json({
      success: true,
      result: {
        summary: {
          totalProducts: products.length,
          totalCostValue,
          totalRetailValue,
          potentialProfit,
          marginPercent,
          lowStockCount,
          outOfStockCount,
        },
        items,
      },
    });
  };

  methods.summary = async (_req: Request, res: Response) => {
    const [total, stockIn, stockOut, adjustments] = await Promise.all([
      prisma.inventoryStock.count({ where: { removed: false } }),
      prisma.inventoryStock.count({ where: { removed: false, type: 'in' } }),
      prisma.inventoryStock.count({ where: { removed: false, type: 'out' } }),
      prisma.inventoryStock.count({ where: { removed: false, type: 'adjustment' } }),
    ]);

    return res.status(200).json({
      success: true,
      result: { total, stockIn, stockOut, adjustments },
      message: 'Successfully get inventory stock summary',
    });
  };

  return methods;
}

module.exports = modelController();
export {};
