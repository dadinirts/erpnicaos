import type { Request, Response } from 'express';
import { prisma } from '@/config/prisma';
import { normalizePayload, withMongoCompat } from '@/utils/serialize';
import { getModelConfig } from '@/models/prismaRegistry';

const createCRUDController = require('@/controllers/middlewaresControllers/createCRUDController');
const methods = createCRUDController('PaymentMode');
const config = getModelConfig('PaymentMode');

methods.create = async (req: Request, res: Response) => {
  const { isDefault } = req.body || {};

  if (isDefault) {
    await prisma.paymentMode.updateMany({ data: { isDefault: false } });
  }

  const countDefault = await prisma.paymentMode.count({
    where: { isDefault: true, removed: false },
  });

  const data = normalizePayload(req.body || {}, config.relationMap, config.allowedFields);
  data.isDefault = countDefault < 1 ? true : Boolean(isDefault);

  const result = await prisma.paymentMode.create({ data: data as any });

  return res.status(200).json({
    success: true,
    result: withMongoCompat(result),
    message: 'payment mode created successfully',
  });
};

methods.delete = async (_req: Request, res: Response) => {
  return res.status(403).json({
    success: false,
    result: null,
    message: "you can't delete payment mode after it has been created",
  });
};

methods.update = async (req: Request, res: Response) => {
  const id = String(req.params.id);
  const paymentMode = await prisma.paymentMode.findFirst({ where: { id, removed: false } });
  if (!paymentMode) {
    return res.status(404).json({
      success: false,
      result: null,
      message: 'No document found',
    });
  }

  const isDefault =
    req.body?.isDefault !== undefined ? Boolean(req.body.isDefault) : paymentMode.isDefault;
  const enabled =
    req.body?.enabled !== undefined ? Boolean(req.body.enabled) : paymentMode.enabled;

  const paymentModeCount = await prisma.paymentMode.count({ where: { removed: false } });
  if ((!enabled || !isDefault) && paymentModeCount <= 1) {
    return res.status(422).json({
      success: false,
      result: null,
      message: 'You cannot disable the paymentMode because it is the only existing one',
    });
  }

  if (!isDefault || (!enabled && isDefault)) {
    const other = await prisma.paymentMode.findFirst({
      where: { id: { not: id }, enabled: true, removed: false },
    });
    if (other) {
      await prisma.paymentMode.update({ where: { id: other.id }, data: { isDefault: true } });
    }
  }

  if (isDefault && enabled) {
    await prisma.paymentMode.updateMany({
      where: { id: { not: id } },
      data: { isDefault: false },
    });
  }

  const data = normalizePayload(req.body || {}, config.relationMap, config.allowedFields);
  const result = await prisma.paymentMode.update({
    where: { id },
    data,
  });

  return res.status(200).json({
    success: true,
    message: 'paymentMode updated successfully',
    result: withMongoCompat(result),
  });
};

module.exports = methods;
export {};
