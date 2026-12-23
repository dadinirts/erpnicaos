import { getModelConfig } from '@/models/prismaRegistry';
import { withMongoCompat } from '@/utils/serialize';

module.exports.getData = async ({ model }: { model: string }) => {
  const config = getModelConfig(model);
  const where: Record<string, unknown> = { removed: false };
  if (config.hasEnabled) where.enabled = true;
  const rows = await config.delegate.findMany({
    where,
    include: config.defaultInclude,
  });
  return withMongoCompat(rows);
};

module.exports.getOne = async ({ model, id }: { model: string; id: string }) => {
  const config = getModelConfig(model);
  const row = await config.delegate.findFirst({
    where: { id, removed: false },
    include: config.defaultInclude,
  });
  return row ? withMongoCompat(row) : null;
};

export {};
