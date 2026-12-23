import type { Request, Response } from 'express';
import { prisma } from '@/config/prisma';

const summary = async (req: Request, res: Response) => {
  let defaultType = 'month';
  const type = req.query.type as string | undefined;

  if (type) {
    if (['week', 'month', 'year'].includes(type)) {
      defaultType = type;
    } else {
      return res.status(400).json({
        success: false,
        result: null,
        message: 'Invalid type',
      });
    }
  }

  const agg = await prisma.payment.aggregate({
    where: { removed: false },
    _count: { _all: true },
    _sum: { amount: true },
  });

  return res.status(200).json({
    success: true,
    result: {
      count: agg._count._all || 0,
      total: agg._sum.amount || 0,
    },
    message: `Successfully fetched the summary of payment invoices for the last ${defaultType}`,
  });
};

module.exports = summary;
export {};
