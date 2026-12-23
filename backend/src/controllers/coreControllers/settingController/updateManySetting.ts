import type { Request, Response } from 'express';
import { prisma } from '@/config/prisma';

const updateManySetting = async (req: Request, res: Response) => {
  const { settings } = req.body || {};
  if (!Array.isArray(settings) || settings.length === 0) {
    return res.status(202).json({
      success: false,
      result: null,
      message: 'No settings provided',
    });
  }

  const updates: Array<{ settingKey: string; settingValue: unknown }> = [];
  for (const setting of settings) {
    if (
      !setting ||
      !Object.prototype.hasOwnProperty.call(setting, 'settingKey') ||
      !Object.prototype.hasOwnProperty.call(setting, 'settingValue')
    ) {
      return res.status(202).json({
        success: false,
        result: null,
        message: 'Settings provided has Error',
      });
    }
    updates.push({
      settingKey: String(setting.settingKey).toLowerCase(),
      settingValue: setting.settingValue,
    });
  }

  let matched = 0;
  await prisma.$transaction(async (tx) => {
    for (const entry of updates) {
      const resUpdate = await tx.setting.updateMany({
        where: { settingKey: entry.settingKey, removed: false },
        data: { settingValue: entry.settingValue as any },
      });
      matched += resUpdate.count;
    }
  });

  if (matched < 1) {
    return res.status(404).json({
      success: false,
      result: null,
      message: 'No settings found to update',
    });
  }

  return res.status(200).json({
    success: true,
    result: [],
    message: 'we update all settings',
  });
};

module.exports = updateManySetting;
export {};
