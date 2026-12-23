import type { Request, Response } from 'express';
import type { ModelConfig } from '@/models/prismaRegistry';

const coerceValue = (raw: unknown): unknown => {
  if (raw === 'true') return true;
  if (raw === 'false') return false;
  return raw;
};

const summary = async (config: ModelConfig, req: Request, res: Response) => {
  const whereAll: Record<string, unknown> = { removed: false };
  const whereFilter: Record<string, unknown> = { removed: false };

  const filterKey = req.query.filter as string | undefined;
  const equal = req.query.equal;
  if (filterKey && equal !== undefined && typeof equal !== 'object') {
    const mapped = config.relationMap[filterKey] || filterKey;
    if (config.allowedFields.has(mapped)) {
      whereFilter[mapped] = coerceValue(equal);
    }
  }

  const [countFilter, countAllDocs] = await Promise.all([
    config.delegate.count({ where: whereFilter }),
    config.delegate.count({ where: whereAll }),
  ]);

  if (countAllDocs > 0) {
    return res.status(200).json({
      success: true,
      result: { countFilter, countAllDocs },
      message: 'Successfully count all documents',
    });
  }

  return res.status(203).json({
    success: false,
    result: [],
    message: 'Collection is Empty',
  });
};

module.exports = summary;
export {};
