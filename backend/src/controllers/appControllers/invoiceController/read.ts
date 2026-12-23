import type { Request, Response } from 'express';
import { prisma } from '@/config/prisma';
import { withMongoCompat } from '@/utils/serialize';

const read = async (req: Request, res: Response) => {
  const result = await prisma.invoice.findFirst({
    where: {
      id: String(req.params.id),
      removed: false,
    },
    include: {
      client: true,
      createdBy: { select: { id: true, name: true } },
      items: { include: { product: true } },
      payments: { where: { removed: false } },
    },
  });

  if (!result) {
    return res.status(404).json({
      success: false,
      result: null,
      message: 'No document found',
    });
  }

  return res.status(200).json({
    success: true,
    result: withMongoCompat(result),
    message: 'we found this document',
  });
};

module.exports = read;
export {};
