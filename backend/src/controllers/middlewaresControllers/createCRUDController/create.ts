import type { Request, Response } from 'express';
import type { ModelConfig } from '@/models/prismaRegistry';
import { normalizePayload, withMongoCompat } from '@/utils/serialize';

const create = async (config: ModelConfig, req: Request, res: Response) => {
  const body = { ...(req.body || {}) } as Record<string, unknown>;
  body.removed = false;
  const data = normalizePayload(body, config.relationMap, config.allowedFields);

  const result = await config.delegate.create({
    data,
    include: config.defaultInclude,
  });

  return res.status(200).json({
    success: true,
    result: withMongoCompat(result),
    message: 'Successfully Created the document in Model',
  });
};

module.exports = create;
export {};
