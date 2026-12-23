import type { Request, Response } from 'express';
import type { ModelConfig } from '@/models/prismaRegistry';
import { withMongoCompat } from '@/utils/serialize';

const read = async (config: ModelConfig, req: Request, res: Response) => {
  const result = await config.delegate.findFirst({
    where: {
      id: req.params.id,
      removed: false,
    },
    include: config.defaultInclude,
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
    message: 'We found this document',
  });
};

module.exports = read;
export {};
