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

  const invoices = await prisma.invoice.findMany({
    where: { removed: false },
    select: {
      total: true,
      credit: true,
      status: true,
      paymentStatus: true,
      expiredDate: true,
    },
  });

  const totalCount = invoices.length;
  const totalAmount = invoices.reduce((acc, inv) => acc + Number(inv.total || 0), 0);
  const now = new Date();

  const statusMap = new Map<string, number>();
  const paymentStatusMap = new Map<string, number>();
  let overdueCount = 0;
  let totalUndue = 0;

  for (const inv of invoices) {
    statusMap.set(inv.status, (statusMap.get(inv.status) || 0) + 1);
    paymentStatusMap.set(inv.paymentStatus, (paymentStatusMap.get(inv.paymentStatus) || 0) + 1);
    if (inv.expiredDate < now) overdueCount++;
    if (inv.paymentStatus === 'unpaid' || inv.paymentStatus === 'partially') {
      totalUndue += Number(inv.total || 0) - Number(inv.credit || 0);
    }
  }

  const toPct = (count: number) => (totalCount > 0 ? Math.round((count / totalCount) * 100) : 0);

  const candidates = [
    ...[...paymentStatusMap.entries()].map(([status, count]) => ({
      status,
      count,
      percentage: toPct(count),
    })),
    ...[...statusMap.entries()].map(([status, count]) => ({
      status,
      count,
      percentage: toPct(count),
    })),
    ...(overdueCount > 0 ? [{ status: 'overdue', count: overdueCount, percentage: toPct(overdueCount) }] : []),
  ];

  const statuses = ['draft', 'pending', 'overdue', 'paid', 'unpaid', 'partially'];
  const performance: Array<Record<string, unknown>> = [];
  for (const s of statuses) {
    const found = candidates.find((item) => item.status === s);
    if (found) performance.push(found);
  }

  return res.status(200).json({
    success: true,
    result: {
      total: totalAmount,
      total_undue: totalUndue,
      type,
      performance,
    },
    message: `Successfully found all invoices for the last ${defaultType}`,
  });
};

module.exports = summary;
export {};
