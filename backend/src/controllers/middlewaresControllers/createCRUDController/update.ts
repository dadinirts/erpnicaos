import type { Request, Response } from 'express';
import type { ModelConfig } from '@/models/prismaRegistry';
import { normalizePayload, withMongoCompat } from '@/utils/serialize';

const update = async (config: ModelConfig, req: Request, res: Response) => {
  const existing = await config.delegate.findFirst({
    where: {
      id: req.params.id,
      removed: false,
    },
  });

  if (!existing) {
    return res.status(404).json({
      success: false,
      result: null,
      message: 'No document found',
    });
  }

  const body = { ...(req.body || {}) } as Record<string, unknown>;
  body.removed = false;
  const data = normalizePayload(body, config.relationMap, config.allowedFields);

  const result = await config.delegate.update({
    where: { id: req.params.id },
    data,
    include: config.defaultInclude,
  });

  return res.status(200).json({
    success: true,
    result: withMongoCompat(result),
    message: 'We update this document',
  });
};

module.exports = update;
export {};
