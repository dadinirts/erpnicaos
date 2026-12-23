import type { Request, Response } from 'express';
import type { AuthenticatedRequest } from '@/types/common';
import { prisma } from '@/config/prisma';
import { extractId, getEffectivePrice, withMongoCompat } from '@/utils/serialize';

const createCRUDController = require('@/controllers/middlewaresControllers/createCRUDController');
const { calculate } = require('@/helpers');
const { increaseBySettingKey } = require('@/middlewares/settings');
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
  const methods = createCRUDController('Quote');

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

    const { items = [], taxRate = 0, discount = 0 } = value;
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

    const { processedItems, subTotal } = await processItems(items);
    const taxTotal = calculate.multiply(subTotal, taxRate / 100);
    const total = calculate.add(subTotal, taxTotal);

    const admin = (req as AuthenticatedRequest).admin as { id?: string; _id?: string } | undefined;
    const createdById = admin?.id || admin?._id;
    if (!createdById) {
      return res.status(401).json({ success: false, result: null, message: 'Unauthorized' });
    }

    const nextNum = Number(await increaseBySettingKey({ settingKey: 'last_quote_number' })) || 1;
    const year = Number(body.year || new Date().getFullYear());

    const created = await prisma.quote.create({
      data: {
        createdById,
        clientId,
        number: Number(body.number || nextNum),
        year,
        content: body.content ?? null,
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
        status: body.status || 'draft',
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

    const updated = await prisma.quote.update({
      where: { id: created.id },
      data: { pdf: `quote-${created.id}.pdf` },
      include: { client: true, items: { include: { product: true } } },
    });

    return res.status(200).json({
      success: true,
      result: withMongoCompat(updated),
      message: 'Quote created successfully',
    });
  };

  methods.update = async (req: Request, res: Response) => {
    const body = { ...(req.body || {}) };
    const { error } = schema.validate(body);
    if (error) {
      return res.status(400).json({
        success: false,
        result: null,
        message: error.details[0]?.message,
      });
    }

    const previousQuote = await prisma.quote.findFirst({
      where: { id: String(req.params.id), removed: false },
    });
    if (!previousQuote) {
      return res.status(404).json({
        success: false,
        result: null,
        message: 'No document found',
      });
    }

    const { items = [], taxRate = 0, discount = 0 } = body;
    if (items.length === 0) {
      return res.status(400).json({
        success: false,
        result: null,
        message: 'Items cannot be empty',
      });
    }

    const { processedItems, subTotal } = await processItems(items);
    const taxTotal = calculate.multiply(subTotal, taxRate / 100);
    const total = calculate.add(subTotal, taxTotal);

    const result = await prisma.$transaction(async (tx) => {
      await tx.quoteItem.deleteMany({ where: { quoteId: previousQuote.id } });
      return tx.quote.update({
        where: { id: previousQuote.id },
        data: {
          clientId: body.client !== undefined ? (extractId(body.client) ?? previousQuote.clientId) : undefined,
          number: body.number !== undefined ? Number(body.number) : undefined,
          year: body.year !== undefined ? Number(body.year) : undefined,
          content: body.content,
          date: body.date ? new Date(body.date) : undefined,
          expiredDate: body.expiredDate ? new Date(body.expiredDate) : undefined,
          taxRate: Number(taxRate),
          subTotal,
          taxTotal,
          total,
          discount: Number(discount),
          status: body.status,
          notes: body.notes,
          pdf: `quote-${previousQuote.id}.pdf`,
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

    return res.status(200).json({
      success: true,
      result: withMongoCompat(result),
      message: 'Quote updated successfully',
    });
  };

  methods.delete = async (req: Request, res: Response) => {
    const existing = await prisma.quote.findFirst({
      where: { id: String(req.params.id), removed: false },
    });
    if (!existing) {
      return res.status(404).json({
        success: false,
        result: null,
        message: 'Quote not found',
      });
    }

    const deleted = await prisma.quote.update({
      where: { id: existing.id },
      data: { removed: true },
      include: { client: true, items: true },
    });

    return res.status(200).json({
      success: true,
      result: withMongoCompat(deleted),
      message: 'Quote deleted successfully',
    });
  };

  methods.mail = async (req: Request, res: Response) => {
    const { sendDocumentEmail } = require('@/services/documentMailService');
    return sendDocumentEmail({ entity: 'quote', id: req.body?.id, res });
  };

  methods.convert = async (req: Request, res: Response) => {
    const quote = await prisma.quote.findFirst({
      where: { id: String(req.params.id), removed: false },
      include: { items: { include: { product: true } } },
    });

    if (!quote) {
      return res.status(404).json({
        success: false,
        result: null,
        message: 'Quote not found',
      });
    }

    const existingInvoice = await prisma.invoice.findFirst({
      where: {
        removed: false,
        converted: { path: ['quote'], equals: quote.id },
      },
      select: { id: true },
    });

    if (existingInvoice) {
      return res.status(400).json({
        success: false,
        result: null,
        message: 'Quote has already been converted to an Invoice',
      });
    }

    const admin = (req as AuthenticatedRequest).admin as { id?: string; _id?: string } | undefined;
    const adminId = admin?.id || admin?._id || quote.createdById;
    const nextInvoiceNumber =
      Number(await increaseBySettingKey({ settingKey: 'last_invoice_number' })) || 1;
    const currentYear = new Date().getFullYear();

    const { updatedQuote, updatedInvoice } = await prisma.$transaction(async (tx) => {
      const invoice = await tx.invoice.create({
        data: {
          createdById: adminId,
          number: nextInvoiceNumber,
          year: currentYear,
          date: new Date(),
          expiredDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
          clientId: quote.clientId,
          taxRate: quote.taxRate,
          subTotal: quote.subTotal,
          taxTotal: quote.taxTotal,
          total: quote.total,
          currency: quote.currency,
          discount: quote.discount,
          notes: quote.notes,
          status: 'draft',
          paymentStatus: 'unpaid',
          converted: { from: 'quote', quote: quote.id },
          items: {
            create: quote.items.map((item) => ({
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
      });

      const inv = await tx.invoice.update({
        where: { id: invoice.id },
        data: { pdf: `invoice-${invoice.id}.pdf` },
        include: { client: true, items: { include: { product: true } } },
      });

      const q = await tx.quote.update({
        where: { id: quote.id },
        data: {
          status: 'accepted',
        },
        include: { client: true, items: { include: { product: true } } },
      });

      return { updatedQuote: q, updatedInvoice: inv };
    });

    return res.status(200).json({
      success: true,
      result: {
        quote: withMongoCompat(updatedQuote),
        invoice: withMongoCompat(updatedInvoice),
      },
      message: 'Quote converted to Invoice successfully',
    });
  };

  return methods;
}

module.exports = modelController();
export {};
