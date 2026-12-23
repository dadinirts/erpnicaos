import type { Request, Response } from 'express';
import { prisma } from '@/config/prisma';
import { withMongoCompat } from '@/utils/serialize';

const listAll = async (req: Request, res: Response) => {
  const sort = String(req.query.sort ?? 'asc').toLowerCase() === 'desc' ? 'desc' : 'asc';
  const result = await prisma.setting.findMany({
    where: {
      removed: false,
      isPrivate: false,
    },
    orderBy: { created: sort },
  });

  if (result.length > 0) {
    return res.status(200).json({
      success: true,
      result: withMongoCompat(result),
      message: 'Successfully found all documents',
    });
  }

  return res.status(203).json({
    success: true,
    result: [],
    message: 'Collection is Empty',
  });
};

module.exports = listAll;
export {};
