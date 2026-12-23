import { prisma } from '@/config/prisma';
import { withMongoCompat } from '@/utils/serialize';

const updateBySettingKey = async ({
  settingKey,
  settingValue,
}: {
  settingKey: string;
  settingValue: unknown;
}) => {
  try {
    if (!settingKey || settingValue === undefined || settingValue === null) {
      return null;
    }
    const result = await prisma.setting.update({
      where: { settingKey: String(settingKey).toLowerCase() },
      data: { settingValue: settingValue as any },
    });
    return withMongoCompat(result);
  } catch {
    return null;
  }
};

module.exports = updateBySettingKey;
export {};
