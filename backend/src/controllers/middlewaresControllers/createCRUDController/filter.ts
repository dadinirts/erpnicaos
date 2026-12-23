import type { Request, Response } from 'express';
import type { ModelConfig } from '@/models/prismaRegistry';
import { withMongoCompat } from '@/utils/serialize';

const coerceValue = (raw: unknown): unknown => {
  if (raw === 'true') return true;
  if (raw === 'false') return false;
  return raw;
};

const filter = async (config: ModelConfig, req: Request, res: Response) => {
  const filterKey = req.query.filter as string | undefined;
  const equal = req.query.equal;

  if (filterKey === undefined || equal === undefined || typeof equal === 'object') {
    return res.status(403).json({
      success: false,
      result: null,
      message: 'filter not provided correctly',
    });
  }

  const mappedField = config.relationMap[filterKey] || filterKey;
  const where: Record<string, unknown> = { removed: false };
  if (config.allowedFields.has(mappedField)) {
    where[mappedField] = coerceValue(equal);
  }

  const result = await config.delegate.findMany({
    where,
    include: config.defaultInclude,
  });

  if (!result || result.length === 0) {
    return res.status(404).json({
      success: false,
      result: [],
      message: 'No document found',
    });
  }

  return res.status(200).json({
    success: true,
    result: withMongoCompat(result),
    message: 'Successfully found all documents',
  });
};

module.exports = filter;
export {};
