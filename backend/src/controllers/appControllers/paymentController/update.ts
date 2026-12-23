import type { Request, Response } from 'express';
import { prisma } from '@/config/prisma';
import { withMongoCompat } from '@/utils/serialize';

const { calculate } = require('@/helpers');

const update = async (req: Request, res: Response) => {
  const amount = Number(req.body?.amount ?? 0);
  if (amount === 0) {
    return res.status(202).json({
      success: false,
      result: null,
      message: "The Minimum Amount couldn't be 0",
    });
  }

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
  const changedAmount = calculate.sub(amount, previousAmount);
  const maxAmount = calculate.sub(calculate.sub(total, discount), previousCredit);

  if (changedAmount > maxAmount) {
    return res.status(202).json({
      success: false,
      result: null,
      message: `The Max Amount you can add is ${maxAmount + previousAmount}`,
      error: `The Max Amount you can add is ${maxAmount + previousAmount}`,
    });
  }

  const nextCredit = calculate.add(previousCredit, changedAmount);
  const paymentStatus =
    calculate.sub(total, discount) === nextCredit
      ? 'paid'
      : nextCredit > 0
      ? 'partially'
      : 'unpaid';

  const result = await prisma.$transaction(async (tx) => {
    const updatedPayment = await tx.payment.update({
      where: { id: previousPayment.id },
      data: {
        number: req.body?.number !== undefined ? Number(req.body.number) : undefined,
        date: req.body?.date ? new Date(req.body.date) : undefined,
        amount,
        ref: req.body?.ref,
        description: req.body?.description,
      },
      include: {
        createdBy: { select: { id: true, name: true, email: true } },
        client: true,
        invoice: true,
      },
    });

    await tx.invoice.update({
      where: { id: invoiceId },
      data: {
        credit: nextCredit,
        paymentStatus,
      },
    });

    return updatedPayment;
  });

  return res.status(200).json({
    success: true,
    result: withMongoCompat(result),
    message: 'Successfully updated the Payment',
  });
};

module.exports = update;
export {};
