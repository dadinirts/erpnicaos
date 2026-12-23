import type { Request, Response } from 'express';
import { prisma } from '@/config/prisma';

const summary = async (_Model: any, _req: Request, res: Response) => {
  const products = await prisma.product.findMany({
    where: { removed: false },
    select: {
      stockQuantity: true,
      reservedQuantity: true,
      minStock: true,
      costPrice: true,
      trackStock: true,
    },
  });

  const total = products.length;
  let lowStock = 0;
  let outOfStock = 0;
  let totalStockQuantity = 0;
  let totalReservedQuantity = 0;
  let totalStockValue = 0;
  let trackStockCount = 0;

  for (const p of products) {
    const qty = Number(p.stockQuantity || 0);
    const resQty = Number(p.reservedQuantity || 0);
    const min = Number(p.minStock || 0);
    const cost = Number(p.costPrice || 0);

    if (qty <= min) lowStock++;
    if (qty === 0) outOfStock++;
    totalStockQuantity += qty;
    totalReservedQuantity += resQty;
    totalStockValue += qty * cost;
    if (p.trackStock) trackStockCount++;
  }

  return res.status(200).json({
    success: true,
    result: {
      total,
      lowStock,
      outOfStock,
      totalStockQuantity,
      totalReservedQuantity,
      totalAvailableQuantity: totalStockQuantity - totalReservedQuantity,
      totalStockValue,
      trackStockCount,
    },
    message: 'Successfully get product summary',
  });
};

module.exports = summary;
export {};
