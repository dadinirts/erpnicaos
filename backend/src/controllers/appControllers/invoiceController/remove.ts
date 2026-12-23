import type { Request, Response } from 'express';
import type { AuthenticatedRequest } from '@/types/common';
import { prisma } from '@/config/prisma';
import { withMongoCompat } from '@/utils/serialize';

const stockService = require('@/services/stockService');

const remove = async (req: Request, res: Response) => {
  const existing = await prisma.invoice.findFirst({
    where: { id: String(req.params.id), removed: false },
    include: { items: true },
  });

  if (!existing) {
    return res.status(404).json({
      success: false,
      result: null,
      message: 'Invoice not found',
    });
  }

  const deletedInvoice = await prisma.invoice.update({
    where: { id: existing.id },
    data: { removed: true },
    include: { items: true, client: true },
  });

  const admin = (req as AuthenticatedRequest).admin as { id?: string; _id?: string } | undefined;
  const adminId = admin?.id || admin?._id;

  for (const item of existing.items) {
    if (item.productId && item.quantity) {
      try {
        if (existing.status === 'draft') {
          await stockService.releaseStock({
            productId: item.productId,
            quantity: item.quantity,
            reference: existing.id,
            referenceModel: 'Invoice',
            notes: `Stock reservation released (invoice deleted) ${existing.number || existing.id}`,
            createdBy: adminId,
          });
        } else {
          await stockService.restoreStock({
            productId: item.productId,
            quantity: item.quantity,
            reference: existing.id,
            referenceModel: 'Invoice',
            notes: `Stock restored (invoice deleted) ${existing.number || existing.id}`,
            createdBy: adminId,
          });
        }
      } catch (error: unknown) {
        const err = error as { message?: string };
        console.error('Stock reversal failed on invoice delete:', err?.message);
      }
    }
  }

  await prisma.payment.updateMany({
    where: { invoiceId: existing.id },
    data: { removed: true },
  });

  return res.status(200).json({
    success: true,
    result: withMongoCompat(deletedInvoice),
    message: 'Invoice deleted successfully',
  });
};

module.exports = remove;
export {};
