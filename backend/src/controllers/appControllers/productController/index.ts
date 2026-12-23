import type { Request, Response } from 'express';
import type { AuthenticatedRequest } from '@/types/common';
import { prisma } from '@/config/prisma';
import { extractId, withMongoCompat } from '@/utils/serialize';

const createCRUDController = require('@/controllers/middlewaresControllers/createCRUDController');
const summary = require('./summary');

function modelController() {
  const methods = createCRUDController('Product');

  methods.create = async (req: Request, res: Response) => {
    const {
      name,
      sku,
      description,
      category,
      price,
      costPrice,
      stockQuantity,
      minStock,
      unit,
      taxRate,
      enabled,
      trackStock,
      allowBackorder,
      station,
      prepTime,
      modifierGroups,
    } = req.body || {};

    const admin = (req as AuthenticatedRequest).admin as { id?: string; _id?: string } | undefined;

    const result = await prisma.product.create({
      data: {
        name: String(name ?? ''),
        sku: sku ?? null,
        description: description ?? null,
        categoryId: extractId(category),
        price: Number(price ?? 0),
        costPrice: Number(costPrice ?? 0),
        stockQuantity: Number(stockQuantity ?? 0),
        minStock: Number(minStock ?? 0),
        unit: unit ?? 'pcs',
        taxRate: Number(taxRate ?? 0),
        enabled: enabled !== undefined ? Boolean(enabled) : true,
        trackStock: trackStock !== undefined ? Boolean(trackStock) : true,
        allowBackorder: allowBackorder !== undefined ? Boolean(allowBackorder) : false,
        station: station ?? 'kitchen',
        prepTime: Number(prepTime ?? 0),
        modifierGroups: modifierGroups ?? [],
        createdById: admin?.id || admin?._id || null,
      },
      include: { category: true },
    });

    return res.status(200).json({
      success: true,
      result: withMongoCompat(result),
      message: 'Product created successfully',
    });
  };

  methods.summary = (req: Request, res: Response) => summary(null, req, res);
  return methods;
}

module.exports = modelController();
export {};
