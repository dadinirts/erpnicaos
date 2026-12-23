import type { Request, Response } from 'express';
import { prisma } from '@/config/prisma';
import { normalizePayload, withMongoCompat } from '@/utils/serialize';
import { getModelConfig } from '@/models/prismaRegistry';

const createCRUDController = require('@/controllers/middlewaresControllers/createCRUDController');
const methods = createCRUDController('Taxes');
const config = getModelConfig('Taxes');

methods.create = async (req: Request, res: Response) => {
  const { isDefault } = req.body || {};

  if (isDefault) {
    await prisma.taxes.updateMany({ data: { isDefault: false } });
  }

  const countDefault = await prisma.taxes.count({
    where: { isDefault: true, removed: false },
  });

  const data = normalizePayload(req.body || {}, config.relationMap, config.allowedFields);
  data.isDefault = countDefault < 1 ? true : Boolean(isDefault);

  const result = await prisma.taxes.create({ data: data as any });

  return res.status(200).json({
    success: true,
    result: withMongoCompat(result),
    message: 'Tax created successfully',
  });
};

methods.delete = async (_req: Request, res: Response) => {
  return res.status(403).json({
    success: false,
    result: null,
    message: "you can't delete tax after it has been created",
  });
};

methods.update = async (req: Request, res: Response) => {
  const id = String(req.params.id);
  const tax = await prisma.taxes.findFirst({ where: { id, removed: false } });
  if (!tax) {
    return res.status(404).json({
      success: false,
      result: null,
      message: 'No document found',
    });
  }

  const isDefault = req.body?.isDefault !== undefined ? Boolean(req.body.isDefault) : tax.isDefault;
  const enabled = req.body?.enabled !== undefined ? Boolean(req.body.enabled) : tax.enabled;

  const taxesCount = await prisma.taxes.count({ where: { removed: false } });
  if ((!enabled || !isDefault) && taxesCount <= 1) {
    return res.status(422).json({
      success: false,
      result: null,
      message: 'You cannot disable the tax because it is the only existing one',
    });
  }

  if (!isDefault || (!enabled && isDefault)) {
    const other = await prisma.taxes.findFirst({
      where: { id: { not: id }, enabled: true, removed: false },
    });
    if (other) {
      await prisma.taxes.update({ where: { id: other.id }, data: { isDefault: true } });
    }
  }

  if (isDefault && enabled) {
    await prisma.taxes.updateMany({
      where: { id: { not: id } },
      data: { isDefault: false },
    });
  }

  const data = normalizePayload(req.body || {}, config.relationMap, config.allowedFields);
  const result = await prisma.taxes.update({
    where: { id },
    data,
  });

  return res.status(200).json({
    success: true,
    message: 'Tax updated successfully',
    result: withMongoCompat(result),
  });
};

module.exports = methods;
export {};
