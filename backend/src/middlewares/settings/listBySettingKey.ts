import { prisma } from '@/config/prisma';
import { withMongoCompat } from '@/utils/serialize';

const listBySettingKey = async ({
  settingKeyArray = [],
}: {
  settingKeyArray?: string[];
}) => {
  try {
    if (!Array.isArray(settingKeyArray) || settingKeyArray.length === 0) {
      return [];
    }
    const results = await prisma.setting.findMany({
      where: {
        removed: false,
        settingKey: { in: settingKeyArray.map((k) => String(k).toLowerCase()) },
      },
    });
    return results.length > 0 ? withMongoCompat(results) : [];
  } catch {
    return [];
  }
};

module.exports = listBySettingKey;
export {};
