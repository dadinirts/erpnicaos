import type { Request, Response } from 'express';
import { prisma } from '@/config/prisma';
import { withMongoCompat } from '@/utils/serialize';

const listBySettingKey = async (req: Request, res: Response) => {
  const settingKeyArray = req.query.settingKeyArray
    ? String(req.query.settingKeyArray)
        .split(',')
        .map((k) => k.trim().toLowerCase())
        .filter(Boolean)
    : [];

  if (settingKeyArray.length === 0) {
    return res.status(202).json({
      success: false,
      result: [],
      message: 'Please provide settings you need',
    });
  }

  const results = await prisma.setting.findMany({
    where: {
      removed: false,
      settingKey: { in: settingKeyArray },
    },
  });

  if (results.length >= 1) {
    return res.status(200).json({
      success: true,
      result: withMongoCompat(results),
      message: 'Successfully found all documents',
    });
  }

  return res.status(202).json({
    success: false,
    result: [],
    message: 'No document found by this request',
  });
};

module.exports = listBySettingKey;
export {};
