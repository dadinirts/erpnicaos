import type { Request, Response } from 'express';
import type { ModelConfig } from '@/models/prismaRegistry';
import { withMongoCompat } from '@/utils/serialize';

const remove = async (config: ModelConfig, req: Request, res: Response) => {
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

  const result = await config.delegate.update({
    where: { id: req.params.id },
    data: { removed: true },
    include: config.defaultInclude,
  });

  return res.status(200).json({
    success: true,
    result: withMongoCompat(result),
    message: 'Successfully Deleted the document',
  });
};

module.exports = remove;
export {};
