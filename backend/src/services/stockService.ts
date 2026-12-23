import { prisma } from '@/config/prisma';
import { withMongoCompat } from '@/utils/serialize';

interface StockError extends Error {
  code?: string;
  available?: number;
}

interface StockOptions {
  productId: string;
  quantity: number;
  type?: 'in' | 'out' | 'adjustment';
  reference?: string;
  referenceModel?: string;
  notes?: string;
  createdBy?: string;
  session?: any;
  tx?: any;
  unitCost?: number;
}

function calculateRound(value: number) {
  const factor = 100;
  return Math.round((value + Number.EPSILON) * factor) / factor;
}

const getClient = (tx?: any) => tx || prisma;

const stockService = {
  async deductStock({
    productId,
    quantity,
    reference,
    referenceModel,
    notes,
    createdBy,
    tx,
    session,
  }: StockOptions) {
    if (!quantity || quantity <= 0) {
      const err: StockError = new Error('Quantity must be greater than zero');
      err.code = 'INVALID_QUANTITY';
      throw err;
    }

    const db = getClient(tx || session);
    const product = await db.product.findFirst({
      where: { id: productId, removed: false },
    });

    if (!product) {
      const err: StockError = new Error('Product not found');
      err.code = 'PRODUCT_NOT_FOUND';
      throw err;
    }
    if (!product.trackStock) {
      return { product: withMongoCompat(product), reserved: false };
    }

    const available = (product.stockQuantity || 0) - (product.reservedQuantity || 0);
    if (available < quantity && !product.allowBackorder) {
      const err: StockError = new Error(
        `Insufficient stock for "${product.name}". Available: ${available}, Requested: ${quantity}`
      );
      err.code = 'INSUFFICIENT_STOCK';
      err.available = available;
      throw err;
    }

    const updated = await db.product.update({
      where: { id: productId },
      data: {
        stockQuantity: { decrement: quantity },
      },
    });

    await db.inventoryStock.create({
      data: {
        productId,
        type: 'out',
        quantity,
        reference: reference ?? null,
        referenceModel: referenceModel ?? null,
        notes: notes || (available < quantity ? 'Stock out (backorder)' : 'Stock out'),
        createdById: createdBy ?? null,
      },
    });

    return { product: withMongoCompat(updated), reserved: false };
  },

  async restoreStock({
    productId,
    quantity,
    reference,
    referenceModel,
    notes,
    createdBy,
    tx,
    session,
  }: StockOptions) {
    if (!quantity || quantity <= 0) {
      const err: StockError = new Error('Quantity must be greater than zero');
      err.code = 'INVALID_QUANTITY';
      throw err;
    }

    const db = getClient(tx || session);
    const product = await db.product.findFirst({
      where: { id: productId, removed: false },
    });

    if (!product) {
      const err: StockError = new Error('Product not found');
      err.code = 'PRODUCT_NOT_FOUND';
      throw err;
    }
    if (!product.trackStock) {
      return { product: withMongoCompat(product), reserved: false };
    }

    const updated = await db.product.update({
      where: { id: productId },
      data: {
        stockQuantity: { increment: quantity },
      },
    });

    await db.inventoryStock.create({
      data: {
        productId,
        type: 'in',
        quantity,
        reference: reference ?? null,
        referenceModel: referenceModel ?? null,
        notes: notes || 'Stock in',
        createdById: createdBy ?? null,
      },
    });

    return { product: withMongoCompat(updated), reserved: false };
  },

  async reserveStock({
    productId,
    quantity,
    tx,
    session,
  }: StockOptions) {
    if (!quantity || quantity <= 0) {
      const err: StockError = new Error('Quantity must be greater than zero');
      err.code = 'INVALID_QUANTITY';
      throw err;
    }

    const db = getClient(tx || session);
    const product = await db.product.findFirst({
      where: { id: productId, removed: false },
    });

    if (!product) {
      const err: StockError = new Error('Product not found');
      err.code = 'PRODUCT_NOT_FOUND';
      throw err;
    }
    if (!product.trackStock) {
      return { product: withMongoCompat(product), reserved: false };
    }

    const available = (product.stockQuantity || 0) - (product.reservedQuantity || 0);
    if (available < quantity && !product.allowBackorder) {
      const err: StockError = new Error(
        `Insufficient available stock for "${product.name}". Available: ${available}, Requested: ${quantity}`
      );
      err.code = 'INSUFFICIENT_STOCK';
      err.available = available;
      throw err;
    }

    const updated = await db.product.update({
      where: { id: productId },
      data: {
        reservedQuantity: { increment: quantity },
      },
    });

    return { product: withMongoCompat(updated), reserved: true };
  },

  async releaseStock({
    productId,
    quantity,
    tx,
    session,
  }: StockOptions) {
    if (!quantity || quantity <= 0) {
      const err: StockError = new Error('Quantity must be greater than zero');
      err.code = 'INVALID_QUANTITY';
      throw err;
    }

    const db = getClient(tx || session);
    const product = await db.product.findFirst({
      where: { id: productId, removed: false },
    });

    if (!product) {
      const err: StockError = new Error('Product not found');
      err.code = 'PRODUCT_NOT_FOUND';
      throw err;
    }
    if (!product.trackStock) {
      return { product: withMongoCompat(product), reserved: false };
    }

    const nextReserved = Math.max(0, (product.reservedQuantity || 0) - quantity);
    const updated = await db.product.update({
      where: { id: productId },
      data: { reservedQuantity: nextReserved },
    });

    return { product: withMongoCompat(updated), reserved: true };
  },

  async adjustStock({
    productId,
    type,
    quantity,
    reference,
    referenceModel,
    notes,
    createdBy,
    tx,
    session,
    unitCost,
  }: StockOptions) {
    if (!quantity || quantity <= 0) {
      const err: StockError = new Error('Quantity must be greater than zero');
      err.code = 'INVALID_QUANTITY';
      throw err;
    }
    if (!type || !['in', 'out', 'adjustment'].includes(type)) {
      const err: StockError = new Error('Invalid stock movement type');
      err.code = 'INVALID_TYPE';
      throw err;
    }

    const db = getClient(tx || session);
    const product = await db.product.findFirst({
      where: { id: productId, removed: false },
    });

    if (!product) {
      const err: StockError = new Error('Product not found');
      err.code = 'PRODUCT_NOT_FOUND';
      throw err;
    }
    if (!product.trackStock) {
      return { product: withMongoCompat(product) };
    }

    let delta = quantity;
    if (type === 'out') {
      const available = (product.stockQuantity || 0) - (product.reservedQuantity || 0);
      if (available < quantity && !product.allowBackorder) {
        const err: StockError = new Error(
          `Insufficient available stock for "${product.name}". Available: ${available}, Requested: ${quantity}`
        );
        err.code = 'INSUFFICIENT_STOCK';
        err.available = available;
        throw err;
      }
      delta = -quantity;
    }

    const updated = await db.product.update({
      where: { id: productId },
      data: {
        stockQuantity: { increment: delta },
      },
    });

    const costTotal = unitCost != null ? calculateRound(unitCost * quantity) : 0;
    const movement = await db.inventoryStock.create({
      data: {
        productId,
        type,
        quantity,
        reference: reference ?? null,
        referenceModel: referenceModel ?? null,
        notes: notes || `Manual stock ${type}`,
        unitCost: unitCost ?? 0,
        costTotal,
        createdById: createdBy ?? null,
      },
      include: { product: true },
    });

    return {
      product: withMongoCompat(updated),
      movement: withMongoCompat(movement),
      type,
      quantity,
    };
  },

  async confirmReservation({
    productId,
    quantity,
    reference,
    referenceModel,
    notes,
    createdBy,
    tx,
    session,
  }: StockOptions) {
    if (!quantity || quantity <= 0) {
      const err: StockError = new Error('Quantity must be greater than zero');
      err.code = 'INVALID_QUANTITY';
      throw err;
    }

    const db = getClient(tx || session);
    const product = await db.product.findFirst({
      where: { id: productId, removed: false },
    });

    if (!product) {
      const err: StockError = new Error('Product not found');
      err.code = 'PRODUCT_NOT_FOUND';
      throw err;
    }
    if (!product.trackStock) {
      return { product: withMongoCompat(product), reserved: false };
    }

    if ((product.reservedQuantity || 0) < quantity) {
      const err: StockError = new Error(
        `Not enough reserved stock for "${product.name}". Reserved: ${product.reservedQuantity}, Requested: ${quantity}`
      );
      err.code = 'INSUFFICIENT_RESERVATION';
      throw err;
    }

    const updated = await db.product.update({
      where: { id: productId },
      data: {
        reservedQuantity: { decrement: quantity },
        stockQuantity: { decrement: quantity },
      },
    });

    await db.inventoryStock.create({
      data: {
        productId,
        type: 'out',
        quantity,
        reference: reference ?? null,
        referenceModel: referenceModel ?? null,
        notes: notes || 'Stock out (reservation confirmed)',
        createdById: createdBy ?? null,
      },
    });

    return { product: withMongoCompat(updated), reserved: false };
  },

  async getAvailableStock(productId: string, tx?: any) {
    const db = getClient(tx);
    const product = await db.product.findFirst({
      where: { id: productId, removed: false },
      select: { stockQuantity: true, reservedQuantity: true },
    });
    if (!product) return null;
    return (product.stockQuantity || 0) - (product.reservedQuantity || 0);
  },
};

module.exports = stockService;
export default stockService;
