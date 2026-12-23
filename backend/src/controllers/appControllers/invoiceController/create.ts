import type { Request, Response } from 'express';
import type { AuthenticatedRequest } from '@/types/common';
import { prisma } from '@/config/prisma';
import { extractId, getEffectivePrice, withMongoCompat } from '@/utils/serialize';

const { calculate } = require('@/helpers');
const { increaseBySettingKey } = require('@/middlewares/settings');
const stockService = require('@/services/stockService');
const schema = require('./schemaValidate');

const create = async (req: Request, res: Response) => {
  const body = { ...(req.body || {}) };
  const { error, value } = schema.validate(body);
  if (error) {
    return res.status(400).json({
      success: false,
      result: null,
      message: error.details[0]?.message,
    });
  }

  const { items = [], taxRate = 0, discount = 0, status = 'draft' } = value;
  let subTotal = 0;
  const processedItems: Array<{
    productId: string | null;
    productSnapshot: { name: string; price: number } | null;
    itemName: string;
    description: string;
    quantity: number;
    price: number;
    total: number;
  }> = [];

  for (const item of items) {
    let itemName = item.itemName || '';
    let price = item.price || 0;
    let productSnapshot: { name: string; price: number } | null = null;
    let productId: string | null = null;
    const quantity = Number(item.quantity || 1);

    const productRef = extractId(item.product);
    if (productRef) {
      const product = await prisma.product.findFirst({
        where: { id: productRef, removed: false },
      });
      if (!product) {
        return res.status(400).json({
          success: false,
          result: null,
          message: `Product not found: ${itemName || productRef}`,
        });
      }
      productId = product.id;
      itemName = itemName || product.name;
      price = item.price !== undefined && item.price !== null ? Number(item.price) : getEffectivePrice(product);
      productSnapshot = { name: product.name, price: getEffectivePrice(product) };

      if (product.trackStock) {
        const available = (product.stockQuantity || 0) - (product.reservedQuantity || 0);
        if (available < quantity && !product.allowBackorder) {
          return res.status(400).json({
            success: false,
            result: null,
            message: `Insufficient stock for "${itemName}". Available: ${available}, Requested: ${quantity}`,
          });
        }
      }
    }

    const itemTotal = calculate.multiply(quantity, price);
    processedItems.push({
      productId,
      productSnapshot,
      itemName,
      description: item.description || '',
      quantity,
      price,
      total: itemTotal,
    });
    subTotal = calculate.add(subTotal, itemTotal);
  }

  const taxTotal = calculate.multiply(subTotal, taxRate / 100);
  const total = calculate.add(subTotal, taxTotal);
  const paymentStatus = calculate.sub(total, discount) === 0 ? 'paid' : 'unpaid';

  const admin = (req as AuthenticatedRequest).admin as { id?: string; _id?: string } | undefined;
  const createdById = admin?.id || admin?._id;
  if (!createdById) {
    return res.status(401).json({ success: false, result: null, message: 'Unauthorized' });
  }

  const nextNum = Number(await increaseBySettingKey({ settingKey: 'last_invoice_number' })) || 1;
  const year = new Date().getFullYear();

  const created = await prisma.invoice.create({
    data: {
      createdById,
      number: nextNum,
      year,
      content: body.content ?? null,
      recurring: body.recurring ?? null,
      date: body.date ? new Date(body.date) : new Date(),
      expiredDate: body.expiredDate
        ? new Date(body.expiredDate)
        : new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
      isGuest: Boolean(body.isGuest),
      clientId: extractId(body.client),
      converted: body.converted ?? undefined,
      taxRate: Number(taxRate),
      subTotal,
      taxTotal,
      total,
      currency: String(body.currency || 'NA').toUpperCase(),
      credit: 0,
      discount: Number(discount),
      paymentStatus,
      isOverdue: Boolean(body.isOverdue),
      approved: Boolean(body.approved),
      notes: body.notes ?? null,
      status,
      files: body.files ?? [],
      items: {
        create: processedItems.map((i) => ({
          productId: i.productId,
          productSnapshot: i.productSnapshot ?? undefined,
          itemName: i.itemName,
          description: i.description,
          quantity: i.quantity,
          price: i.price,
          total: i.total,
        })),
      },
    },
    include: {
      client: true,
      items: { include: { product: true } },
      payments: { where: { removed: false } },
    },
  });

  const fileId = `invoice-${created.id}.pdf`;
  const updated = await prisma.invoice.update({
    where: { id: created.id },
    data: { pdf: fileId },
    include: {
      client: true,
      items: { include: { product: true } },
      payments: { where: { removed: false } },
    },
  });

  for (const item of processedItems) {
    if (item.productId && item.quantity) {
      const movementNotes = `Stock for invoice ${updated.number || updated.id}`;
      if (status === 'draft') {
        await stockService.reserveStock({
          productId: item.productId,
          quantity: item.quantity,
          reference: updated.id,
          referenceModel: 'Invoice',
          notes: `${movementNotes} (reserved)`,
          createdBy: createdById,
        });
      } else {
        await stockService.deductStock({
          productId: item.productId,
          quantity: item.quantity,
          reference: updated.id,
          referenceModel: 'Invoice',
          notes: movementNotes,
          createdBy: createdById,
        });
      }
    }
  }

  return res.status(200).json({
    success: true,
    result: withMongoCompat(updated),
    message: 'Invoice created successfully',
  });
};

module.exports = create;
export {};
