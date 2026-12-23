import type { Request, Response } from 'express';
import { prisma } from '@/config/prisma';
import { withMongoCompat } from '@/utils/serialize';

const updateBySettingKey = async (req: Request, res: Response) => {
  const settingKey = req.params.settingKey ? String(req.params.settingKey).toLowerCase() : undefined;

  if (!settingKey) {
    return res.status(202).json({
      success: false,
      result: null,
      message: 'No settingKey provided',
    });
  }

  const { settingValue } = req.body || {};
  if (settingValue === undefined || settingValue === null) {
    return res.status(202).json({
      success: false,
      result: null,
      message: 'No settingValue provided',
    });
  }

  const existing = await prisma.setting.findFirst({
    where: { settingKey, removed: false },
  });
  if (!existing) {
    return res.status(404).json({
      success: false,
      result: null,
      message: `No document found by this settingKey: ${settingKey}`,
    });
  }

  const result = await prisma.setting.update({
    where: { id: existing.id },
    data: { settingValue: settingValue as any },
  });

  return res.status(200).json({
    success: true,
    result: withMongoCompat(result),
    message: `we update this document by this settingKey: ${settingKey}`,
  });
};

module.exports = updateBySettingKey;
export {};
