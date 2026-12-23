import { prisma } from '@/config/prisma';
import { withMongoCompat } from '@/utils/serialize';

const listAllSettings = async () => {
  try {
    const result = await prisma.setting.findMany({
      where: { removed: false },
    });
    return result.length > 0 ? withMongoCompat(result) : [];
  } catch {
    return [];
  }
};

module.exports = listAllSettings;
export {};
