const moment = require('moment');
import type { Request, Response } from 'express';
import { prisma } from '@/config/prisma';

const summary = async (_Model: any, req: Request, res: Response) => {
  let defaultType = 'month';
  const type = req.query.type as string | undefined;

  if (type && ['week', 'month', 'year'].includes(type)) {
    defaultType = type;
  } else if (type) {
    return res.status(400).json({
      success: false,
      result: null,
      message: 'Invalid type',
    });
  }

  const currentDate = moment();
  const startDate = currentDate.clone().startOf(defaultType).toDate();
  const endDate = currentDate.clone().endOf(defaultType).toDate();

  const [totalClients, totalNewClients, activeClientsRows] = await Promise.all([
    prisma.client.count({ where: { removed: false, enabled: true } }),
    prisma.client.count({
      where: {
        removed: false,
        enabled: true,
        created: { gte: startDate, lte: endDate },
      },
    }),
    prisma.invoice.findMany({
      where: { removed: false, clientId: { not: null } },
      select: { clientId: true },
      distinct: ['clientId'],
    }),
  ]);

  const activeClients = activeClientsRows.length;
  const totalActiveClientsPercentage = totalClients > 0 ? (activeClients / totalClients) * 100 : 0;
  const totalNewClientsPercentage = totalClients > 0 ? (totalNewClients / totalClients) * 100 : 0;

  return res.status(200).json({
    success: true,
    result: {
      new: Math.round(totalNewClientsPercentage),
      active: Math.round(totalActiveClientsPercentage),
    },
    message: 'Successfully get summary of new clients',
  });
};

module.exports = summary;
export {};
