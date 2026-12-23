import type { Request, Response } from 'express';
import type { AuthenticatedRequest } from '@/types/common';
import { prisma } from '@/config/prisma';
import { extractId, getEffectivePrice, withMongoCompat } from '@/utils/serialize';

const { calculate } = require('@/helpers');
const stockService = require('@/services/stockService');
const schema = require('./schemaValidate');

const update = async (req: Request, res: Response) => {
  const body = { ...(req.body || {}) };
  const { error, value } = schema.validate(body);
  if (error) {
    return res.status(400).json({
      success: false,
      result: null,
      message: error.details[0]?.message,
    });
  }

  const invoiceId = String(req.params.id);
  const previousInvoice = await prisma.invoice.findFirst({
    where: { id: invoiceId, removed: false },
    include: { items: true },
  });

  if (!previousInvoice) {
    return res.status(404).json({
      success: false,
      result: null,
      message: 'No document found',
    });
  }

  const { items = [], taxRate = 0, discount = 0 } = value;
  if (items.length === 0) {
    return res.status(400).json({
      success: false,
      result: null,
      message: 'Items cannot be empty',
    });
  }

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
    const quantity = Number(item.quantity || 1);
    let itemName = item.itemName || '';
    let price = Number(item.price || 0);
    let productSnapshot: { name: string; price: number } | null = null;
    let productId: string | null = null;

    const productRef = extractId(item.product);
    if (productRef) {
      const product = await prisma.product.findFirst({
        where: { id: productRef, removed: false },
      });
      if (product) {
        productId = product.id;
        itemName = itemName || product.name;
        price = item.price !== undefined && item.price !== null ? Number(item.price) : getEffectivePrice(product);
        productSnapshot = { name: product.name, price: getEffectivePrice(product) };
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
  const credit = previousInvoice.credit || 0;
  const paymentStatus =
    calculate.sub(total, discount) === credit ? 'paid' : credit > 0 ? 'partially' : 'unpaid';
  const newStatus = value?.status || previousInvoice.status;
  const admin = (req as AuthenticatedRequest).admin as { id?: string; _id?: string } | undefined;
  const adminId = admin?.id || admin?._id;

  const result = await prisma.$transaction(async (tx) => {
    await tx.invoiceItem.deleteMany({ where: { invoiceId } });
    return tx.invoice.update({
      where: { id: invoiceId },
      data: {
        number: body.number !== undefined ? Number(body.number) : undefined,
        year: body.year !== undefined ? Number(body.year) : undefined,
        content: body.content,
        recurring: body.recurring,
        date: body.date ? new Date(body.date) : undefined,
        expiredDate: body.expiredDate ? new Date(body.expiredDate) : undefined,
        clientId: body.client !== undefined ? extractId(body.client) : undefined,
        taxRate: Number(taxRate),
        subTotal,
        taxTotal,
        total,
        discount: Number(discount),
        paymentStatus,
        notes: body.notes,
        status: newStatus,
        pdf: `invoice-${req.params.id}.pdf`,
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
  });

  // Reverse previous stock actions
  for (const oldItem of previousInvoice.items) {
    if (oldItem.productId && oldItem.quantity) {
      if (previousInvoice.status === 'draft') {
        await stockService.releaseStock({
          productId: oldItem.productId,
          quantity: oldItem.quantity,
          reference: previousInvoice.id,
          referenceModel: 'Invoice',
          notes: `Stock reservation released (invoice update) ${previousInvoice.number || previousInvoice.id}`,
          createdBy: adminId,
        });
      } else {
        await stockService.restoreStock({
          productId: oldItem.productId,
          quantity: oldItem.quantity,
          reference: previousInvoice.id,
          referenceModel: 'Invoice',
          notes: `Stock in (reversal) for invoice ${previousInvoice.number || previousInvoice.id} on update`,
          createdBy: adminId,
        });
      }
    }
  }

  // Apply new stock actions
  for (const item of processedItems) {
    if (item.productId && item.quantity) {
      const movementNotes = `Stock for invoice ${result.number || result.id}`;
      if (newStatus === 'draft') {
        await stockService.reserveStock({
          productId: item.productId,
          quantity: item.quantity,
          reference: result.id,
          referenceModel: 'Invoice',
          notes: `${movementNotes} (reserved)`,
          createdBy: adminId,
        });
      } else {
        await stockService.deductStock({
          productId: item.productId,
          quantity: item.quantity,
          reference: result.id,
          referenceModel: 'Invoice',
          notes: movementNotes,
          createdBy: adminId,
        });
      }
    }
  }

  return res.status(200).json({
    success: true,
    result: withMongoCompat(result),
    message: 'we update this document',
  });
};

module.exports = update;
export {};
