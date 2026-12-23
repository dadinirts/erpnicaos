import { prisma } from '@/config/prisma';

/**
 * Atomically increment a numeric setting by 1 inside a PostgreSQL transaction.
 */
const increaseBySettingKey = async ({ settingKey }: { settingKey: string }) => {
  try {
    if (!settingKey) return null;
    const key = String(settingKey).toLowerCase();

    const nextValue = await prisma.$transaction(async (tx) => {
      const current = await tx.setting.findFirst({
        where: { settingKey: key, removed: false },
      });
      if (!current) return null;

      const parsed = parseInt(String(current.settingValue ?? 0), 10);
      const incremented = (Number.isFinite(parsed) ? parsed : 0) + 1;

      await tx.setting.update({
        where: { id: current.id },
        data: { settingValue: incremented },
      });

      return incremented;
    });

    return nextValue;
  } catch {
    return null;
  }
};

module.exports = increaseBySettingKey;
export {};
