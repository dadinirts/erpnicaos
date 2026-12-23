import type { Request, Response } from 'express';
import type { AuthenticatedRequest } from '@/types/common';
import { prisma } from '@/config/prisma';
import { extractId, getEffectivePrice, withMongoCompat } from '@/utils/serialize';

const createCRUDController = require('@/controllers/middlewaresControllers/createCRUDController');
const { calculate } = require('@/helpers');
const { increaseBySettingKey } = require('@/middlewares/settings');
const stockService = require('@/services/stockService');
const schema = require('./schemaValidate');

const processItems = async (
  items: Array<{
    product?: { _id: string } | string;
    quantity?: number;
    itemName?: string;
    price?: number;
    description?: string;
  }>
) => {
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

  return { processedItems, subTotal };
};

function modelController() {
  const methods = createCRUDController('SalesOrder');

  methods.create = async (req: Request, res: Response) => {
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
    if (items.length === 0) {
      return res.status(400).json({
        success: false,
        result: null,
        message: 'Items cannot be empty',
      });
    }

    const clientId = extractId(body.client);
    if (!clientId) {
      return res.status(400).json({
        success: false,
        result: null,
        message: 'Client is required',
      });
    }

    const admin = (req as AuthenticatedRequest).admin as { id?: string; _id?: string } | undefined;
    const createdById = admin?.id || admin?._id;
    if (!createdById) {
      return res.status(401).json({ success: false, result: null, message: 'Unauthorized' });
    }

    const { processedItems, subTotal } = await processItems(items);
    const taxTotal = calculate.multiply(subTotal, taxRate / 100);
    const total = calculate.add(subTotal, taxTotal);

    const nextSONumber =
      Number(await increaseBySettingKey({ settingKey: 'last_sales_order_number' })) || 1;
    const currentYear = new Date().getFullYear();

    const result = await prisma.salesOrder.create({
      data: {
        createdById,
        clientId,
        number: nextSONumber,
        year: currentYear,
        date: body.date ? new Date(body.date) : new Date(),
        expiredDate: body.expiredDate
          ? new Date(body.expiredDate)
          : new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
        taxRate: Number(taxRate),
        subTotal,
        taxTotal,
        total,
        currency: String(body.currency || 'NA').toUpperCase(),
        discount: Number(discount),
        status,
        notes: body.notes ?? null,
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
      include: { client: true, items: { include: { product: true } } },
    });

    for (const item of processedItems) {
      if (item.productId && item.quantity) {
        const movementNotes = `Stock for sales order ${result.number || result.id}`;
        if (['draft', 'pending'].includes(status)) {
          await stockService.reserveStock({
            productId: item.productId,
            quantity: item.quantity,
            reference: result.id,
            referenceModel: 'SalesOrder',
            notes: `${movementNotes} (reserved)`,
            createdBy: createdById,
          });
        } else if (['confirmed', 'shipped', 'delivered'].includes(status)) {
          await stockService.deductStock({
            productId: item.productId,
            quantity: item.quantity,
            reference: result.id,
            referenceModel: 'SalesOrder',
            notes: movementNotes,
            createdBy: createdById,
          });
        }
      }
    }

    return res.status(200).json({
      success: true,
      result: withMongoCompat(result),
      message: 'Sales Order created successfully',
    });
  };

  methods.update = async (req: Request, res: Response) => {
    const body = { ...(req.body || {}) };
    const { error, value } = schema.validate(body);
    if (error) {
      return res.status(400).json({
        success: false,
        result: null,
        message: error.details[0]?.message,
      });
    }

    const previousOrder = await prisma.salesOrder.findFirst({
      where: { id: String(req.params.id), removed: false },
      include: { items: true },
    });
    if (!previousOrder) {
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

    const newStatus = value?.status || previousOrder.status;
    const { processedItems, subTotal } = await processItems(items);
    const taxTotal = calculate.multiply(subTotal, taxRate / 100);
    const total = calculate.add(subTotal, taxTotal);

    const admin = (req as AuthenticatedRequest).admin as { id?: string; _id?: string } | undefined;
    const adminId = admin?.id || admin?._id;

    const result = await prisma.$transaction(async (tx) => {
      await tx.salesOrderItem.deleteMany({ where: { salesOrderId: previousOrder.id } });
      return tx.salesOrder.update({
        where: { id: previousOrder.id },
        data: {
          clientId:
            body.client !== undefined ? (extractId(body.client) ?? previousOrder.clientId) : undefined,
          date: body.date ? new Date(body.date) : undefined,
          expiredDate: body.expiredDate ? new Date(body.expiredDate) : undefined,
          taxRate: Number(taxRate),
          subTotal,
          taxTotal,
          total,
          discount: Number(discount),
          status: newStatus,
          notes: body.notes,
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
        include: { client: true, items: { include: { product: true } } },
      });
    });

    for (const oldItem of previousOrder.items) {
      if (oldItem.productId && oldItem.quantity) {
        if (['draft', 'pending', 'cancelled'].includes(previousOrder.status)) {
          await stockService.releaseStock({
            productId: oldItem.productId,
            quantity: oldItem.quantity,
            reference: previousOrder.id,
            referenceModel: 'SalesOrder',
            notes: `Stock reservation released (sales order update) ${previousOrder.number || previousOrder.id}`,
            createdBy: adminId,
          });
        } else if (['confirmed', 'shipped', 'delivered'].includes(previousOrder.status)) {
          await stockService.restoreStock({
            productId: oldItem.productId,
            quantity: oldItem.quantity,
            reference: previousOrder.id,
            referenceModel: 'SalesOrder',
            notes: `Stock restored (sales order update) ${previousOrder.number || previousOrder.id}`,
            createdBy: adminId,
          });
        }
      }
    }

    for (const item of processedItems) {
      if (item.productId && item.quantity) {
        const movementNotes = `Stock for sales order ${result.number || result.id}`;
        if (['draft', 'pending'].includes(newStatus)) {
          await stockService.reserveStock({
            productId: item.productId,
            quantity: item.quantity,
            reference: result.id,
            referenceModel: 'SalesOrder',
            notes: `${movementNotes} (reserved)`,
            createdBy: adminId,
          });
        } else if (['confirmed', 'shipped', 'delivered'].includes(newStatus)) {
          await stockService.deductStock({
            productId: item.productId,
            quantity: item.quantity,
            reference: result.id,
            referenceModel: 'SalesOrder',
            notes: movementNotes,
            createdBy: adminId,
          });
        }
      }
    }

    return res.status(200).json({
      success: true,
      result: withMongoCompat(result),
      message: 'Sales Order updated successfully',
    });
  };

  methods.delete = async (req: Request, res: Response) => {
    const existing = await prisma.salesOrder.findFirst({
      where: { id: String(req.params.id), removed: false },
      include: { items: true },
    });
    if (!existing) {
      return res.status(404).json({
        success: false,
        result: null,
        message: 'Sales Order not found',
      });
    }

    const deletedOrder = await prisma.salesOrder.update({
      where: { id: existing.id },
      data: { removed: true },
      include: { client: true, items: true },
    });

    const admin = (req as AuthenticatedRequest).admin as { id?: string; _id?: string } | undefined;
    const adminId = admin?.id || admin?._id;

    for (const item of existing.items) {
      if (item.productId && item.quantity) {
        try {
          if (['draft', 'pending'].includes(existing.status)) {
            await stockService.releaseStock({
              productId: item.productId,
              quantity: item.quantity,
              reference: existing.id,
              referenceModel: 'SalesOrder',
              notes: `Stock reservation released (sales order deleted) ${existing.number || existing.id}`,
              createdBy: adminId,
            });
          } else if (['confirmed', 'shipped', 'delivered'].includes(existing.status)) {
            await stockService.restoreStock({
              productId: item.productId,
              quantity: item.quantity,
              reference: existing.id,
              referenceModel: 'SalesOrder',
              notes: `Stock restored (sales order deleted) ${existing.number || existing.id}`,
              createdBy: adminId,
            });
          }
        } catch (error: unknown) {
          const err = error as { message?: string };
          console.error('Stock reversal failed on sales order delete:', err?.message);
        }
      }
    }

    return res.status(200).json({
      success: true,
      result: withMongoCompat(deletedOrder),
      message: 'Sales Order deleted successfully',
    });
  };

  methods.convert = async (req: Request, res: Response) => {
    const salesOrder = await prisma.salesOrder.findFirst({
      where: { id: String(req.params.id), removed: false },
      include: { items: { include: { product: true } } },
    });

    if (!salesOrder) {
      return res.status(404).json({
        success: false,
        result: null,
        message: 'Sales Order not found',
      });
    }
    if (salesOrder.status === 'invoiced') {
      return res.status(400).json({
        success: false,
        result: null,
        message: 'Sales Order already converted to Invoice',
      });
    }
    if (salesOrder.status === 'cancelled') {
      return res.status(400).json({
        success: false,
        result: null,
        message: 'Cannot convert cancelled Sales Order',
      });
    }

    const admin = (req as AuthenticatedRequest).admin as { id?: string; _id?: string } | undefined;
    const adminId = admin?.id || admin?._id || salesOrder.createdById;

    if (['draft', 'pending'].includes(salesOrder.status)) {
      for (const item of salesOrder.items) {
        if (item.productId && item.quantity) {
          await stockService.confirmReservation({
            productId: item.productId,
            quantity: item.quantity,
            reference: salesOrder.id,
            referenceModel: 'SalesOrder',
            notes: `Stock confirmed from sales order ${salesOrder.number || salesOrder.id}`,
            createdBy: adminId,
          });
        }
      }
    }

    const nextInvoiceNumber =
      Number(await increaseBySettingKey({ settingKey: 'last_invoice_number' })) || 1;
    const currentYear = new Date().getFullYear();

    const invoice = await prisma.invoice.create({
      data: {
        createdById: adminId,
        number: nextInvoiceNumber,
        year: currentYear,
        date: new Date(),
        expiredDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
        clientId: salesOrder.clientId,
        taxRate: salesOrder.taxRate,
        subTotal: salesOrder.subTotal,
        taxTotal: salesOrder.taxTotal,
        total: salesOrder.total,
        currency: salesOrder.currency,
        discount: salesOrder.discount,
        notes: salesOrder.notes,
        status: 'sent',
        paymentStatus: 'unpaid',
        converted: { from: 'salesOrder', salesOrder: salesOrder.id },
        items: {
          create: salesOrder.items.map((item) => ({
            productId: item.productId,
            productSnapshot: (item.productSnapshot ?? undefined) as any,
            itemName: item.itemName,
            description: item.description,
            quantity: item.quantity,
            price: item.price,
            total: item.total,
          })),
        },
      },
      include: { client: true, items: { include: { product: true } } },
    });

    const updatedInvoice = await prisma.invoice.update({
      where: { id: invoice.id },
      data: { pdf: `invoice-${invoice.id}.pdf` },
      include: { client: true, items: { include: { product: true } } },
    });

    await prisma.salesOrder.update({
      where: { id: salesOrder.id },
      data: {
        status: 'invoiced',
        convertedInvoiceId: updatedInvoice.id,
      },
    });

    return res.status(200).json({
      success: true,
      result: {
        salesOrder: withMongoCompat({
          ...salesOrder,
          status: 'invoiced',
          convertedInvoiceId: updatedInvoice.id,
        }),
        invoice: withMongoCompat(updatedInvoice),
      },
      message: 'Sales Order converted to Invoice successfully',
    });
  };

  methods.mail = async (req: Request, res: Response) => {
    const { sendDocumentEmail } = require('@/services/documentMailService');
    return sendDocumentEmail({ entity: 'salesOrder', id: req.body?.id, res });
  };

  return methods;
}

module.exports = modelController();
export {};
