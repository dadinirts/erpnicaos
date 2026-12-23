import type { Request, Response } from 'express';
import type { ModelConfig } from '@/models/prismaRegistry';
import { withMongoCompat } from '@/utils/serialize';

const listAll = async (config: ModelConfig, req: Request, res: Response) => {
  const sort = String(req.query.sort ?? 'desc').toLowerCase() === 'asc' ? 'asc' : 'desc';
  const where: Record<string, unknown> = { removed: false };
  if (config.hasEnabled) {
    where.enabled = true;
  }

  const rows = await config.delegate.findMany({
    where,
    orderBy: { created: sort },
    include: config.defaultInclude,
  });

  if (rows.length > 0) {
    return res.status(200).json({
      success: true,
      result: withMongoCompat(rows),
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
