import type { Request, Response } from 'express';
import type { AuthenticatedRequest } from '@/types/common';
import { prisma } from '@/config/prisma';
import { extractId, withMongoCompat } from '@/utils/serialize';

const { calculate } = require('@/helpers');

const create = async (req: Request, res: Response) => {
  const amount = Number(req.body?.amount ?? 0);
  if (!amount || amount <= 0) {
    return res.status(202).json({
      success: false,
      result: null,
      message: "The Minimum Amount couldn't be 0",
    });
  }

  const invoiceId = extractId(req.body?.invoice);
  if (!invoiceId) {
    return res.status(400).json({
      success: false,
      result: null,
      message: 'Invoice is required',
    });
  }

  const currentInvoice = await prisma.invoice.findFirst({
    where: { id: invoiceId, removed: false },
  });
  if (!currentInvoice) {
    return res.status(404).json({
      success: false,
      result: null,
      message: 'Invoice not found',
    });
  }

  const maxAmount = calculate.sub(
    calculate.sub(currentInvoice.total, currentInvoice.discount),
    currentInvoice.credit
  );

  if (amount > maxAmount) {
    return res.status(202).json({
      success: false,
      result: null,
      message: `The Max Amount you can add is ${maxAmount}`,
    });
  }

  const admin = (req as AuthenticatedRequest).admin as { id?: string; _id?: string } | undefined;
  const createdById = admin?.id || admin?._id;
  if (!createdById) {
    return res.status(401).json({ success: false, result: null, message: 'Unauthorized' });
  }

  const nextCredit = calculate.add(currentInvoice.credit, amount);
  const netDue = calculate.sub(currentInvoice.total, currentInvoice.discount);
  const paymentStatus = netDue === nextCredit ? 'paid' : nextCredit > 0 ? 'partially' : 'unpaid';

  const result = await prisma.$transaction(async (tx) => {
    const payment = await tx.payment.create({
      data: {
        createdById,
        number: Number(req.body?.number ?? 1),
        isGuest: Boolean(req.body?.isGuest),
        clientId: extractId(req.body?.client) ?? currentInvoice.clientId,
        invoiceId: currentInvoice.id,
        date: req.body?.date ? new Date(req.body.date) : new Date(),
        amount,
        currency: String(req.body?.currency || currentInvoice.currency || 'NA').toUpperCase(),
        ref: req.body?.ref ?? null,
        description: req.body?.description ?? null,
      },
      include: {
        createdBy: { select: { id: true, name: true, email: true } },
        client: true,
        invoice: true,
      },
    });

    await tx.invoice.update({
      where: { id: currentInvoice.id },
      data: {
        credit: nextCredit,
        paymentStatus,
      },
    });

    return payment;
  });

  return res.status(200).json({
    success: true,
    result: withMongoCompat(result),
    message: 'Payment Invoice created successfully',
  });
};

module.exports = create;
export {};
