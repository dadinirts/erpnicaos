import type { Request, Response } from 'express';
import type { AuthenticatedRequest } from '@/types/common';
import { prisma } from '@/config/prisma';
import { withMongoCompat } from '@/utils/serialize';

const createCRUDController = require('@/controllers/middlewaresControllers/createCRUDController');

function modelController() {
  const methods = createCRUDController('ProductCategory');

  methods.create = async (req: Request, res: Response) => {
    const { name, description, enabled } = req.body || {};
    const admin = (req as AuthenticatedRequest).admin as { id?: string; _id?: string } | undefined;

    const result = await prisma.productCategory.create({
      data: {
        name: String(name ?? ''),
        description: description ?? null,
        enabled: enabled !== undefined ? Boolean(enabled) : true,
        createdById: admin?.id || admin?._id || null,
      },
    });

    return res.status(200).json({
      success: true,
      result: withMongoCompat(result),
      message: 'Product category created successfully',
    });
  };

  return methods;
}

module.exports = modelController();
export {};
