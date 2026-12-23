import type { Request, Response } from 'express';
import { prisma } from '@/config/prisma';
import { withMongoCompat } from '@/utils/serialize';

const remove = async (req: Request, res: Response) => {
  const previousPayment = await prisma.payment.findFirst({
    where: { id: String(req.params.id), removed: false },
    include: { invoice: true },
  });

  if (!previousPayment) {
    return res.status(404).json({
      success: false,
      result: null,
      message: 'No document found',
    });
  }

  const previousAmount = previousPayment.amount;
  const { id: invoiceId, total, discount, credit: previousCredit } = previousPayment.invoice;
  const nextCredit = Math.max(0, previousCredit - previousAmount);

  const paymentStatus =
    total - discount === nextCredit ? 'paid' : nextCredit > 0 ? 'partially' : 'unpaid';

  const result = await prisma.$transaction(async (tx) => {
    const deleted = await tx.payment.update({
      where: { id: previousPayment.id },
      data: { removed: true },
      include: { client: true, invoice: true },
    });

    await tx.invoice.update({
      where: { id: invoiceId },
      data: {
        credit: nextCredit,
        paymentStatus,
      },
    });

    return deleted;
  });

  return res.status(200).json({
    success: true,
    result: withMongoCompat(result),
    message: 'Successfully Deleted the document',
  });
};

module.exports = remove;
export {};
