import { prisma } from '@/config/prisma';
import { withMongoCompat } from '@/utils/serialize';

const readBySettingKey = async ({ settingKey }: { settingKey: string }) => {
  try {
    if (!settingKey) return null;
    const result = await prisma.setting.findFirst({
      where: { settingKey: String(settingKey).toLowerCase(), removed: false },
    });
    return result ? withMongoCompat(result) : null;
  } catch {
    return null;
  }
};

module.exports = readBySettingKey;
export {};
