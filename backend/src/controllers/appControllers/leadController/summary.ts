import type { Request, Response } from 'express';
import { prisma } from '@/config/prisma';

module.exports = async (_Model: any, _req: Request, res: Response) => {
  const [total, newLeads, active, reached, interested, notInterested] = await Promise.all([
    prisma.lead.count({ where: { removed: false } }),
    prisma.lead.count({ where: { removed: false, status: 'new' } }),
    prisma.lead.count({ where: { removed: false, status: { not: 'not interested' } } }),
    prisma.lead.count({ where: { removed: false, status: 'reached' } }),
    prisma.lead.count({ where: { removed: false, status: 'interested' } }),
    prisma.lead.count({ where: { removed: false, status: 'not interested' } }),
  ]);

  return res.status(200).json({
    success: true,
    result: { total, newLeads, active, reached, interested, notInterested },
    message: 'Successfully get summary of leads',
  });
};

export {};
