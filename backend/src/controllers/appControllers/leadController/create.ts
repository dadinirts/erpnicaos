import type { Request, Response } from 'express';
import type { AuthenticatedRequest } from '@/types/common';
import { prisma } from '@/config/prisma';
import { withMongoCompat } from '@/utils/serialize';
const schema = require('./schemaValidate');

module.exports = async (_Model: any, req: Request, res: Response) => {
  const { error, value } = schema.validate(req.body);
  if (error) {
    return res.status(400).json({
      success: false,
      result: null,
      error,
      message: error.details[0].message,
    });
  }

  const admin = (req as AuthenticatedRequest).admin as { id?: string; _id?: string } | undefined;
  const result = await prisma.lead.create({
    data: {
      ...value,
      createdById: admin?.id || admin?._id || null,
    },
  });

  return res.status(200).json({
    success: true,
    result: withMongoCompat(result),
    message: 'Successfully Created the lead',
  });
};

export {};
