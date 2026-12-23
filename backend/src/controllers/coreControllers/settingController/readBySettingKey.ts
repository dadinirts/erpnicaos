import type { Request, Response } from 'express';
import { prisma } from '@/config/prisma';
import { withMongoCompat } from '@/utils/serialize';

const readBySettingKey = async (req: Request, res: Response) => {
  const settingKey = req.params.settingKey ? String(req.params.settingKey).toLowerCase() : undefined;

  if (!settingKey) {
    return res.status(202).json({
      success: false,
      result: null,
      message: 'No settingKey provided',
    });
  }

  const result = await prisma.setting.findFirst({
    where: { settingKey, removed: false },
  });

  if (!result) {
    return res.status(404).json({
      success: false,
      result: null,
      message: `No document found by this settingKey: ${settingKey}`,
    });
  }

  return res.status(200).json({
    success: true,
    result: withMongoCompat(result),
    message: `we found this document by this settingKey: ${settingKey}`,
  });
};

module.exports = readBySettingKey;
export {};
