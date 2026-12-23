import type { Request, Response } from 'express';
import type { ModelConfig } from '@/models/prismaRegistry';
import { withMongoCompat } from '@/utils/serialize';

const search = async (config: ModelConfig, req: Request, res: Response) => {
  const q = String(req.query.q ?? '').trim();
  const requestedFields = req.query.fields
    ? String(req.query.fields)
        .split(',')
        .map((f) => f.trim())
        .filter((f) => config.allowedFields.has(f))
    : config.searchableFields;

  const where: Record<string, unknown> = { removed: false };
  if (requestedFields.length > 0 && q.length > 0) {
    where.OR = requestedFields.map((field) => ({
      [field]: { contains: q, mode: 'insensitive' },
    }));
  }

  const rows = await config.delegate.findMany({
    where,
    take: 20,
    include: config.defaultInclude,
  });

  if (rows.length >= 1) {
    return res.status(200).json({
      success: true,
      result: withMongoCompat(rows),
      message: 'Successfully found all documents',
    });
  }

  return res.status(202).json({
    success: false,
    result: [],
    message: 'No document found by this request',
  });
};

module.exports = search;
export {};
