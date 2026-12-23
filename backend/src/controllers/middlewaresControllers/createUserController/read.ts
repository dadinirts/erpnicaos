import type { Request, Response } from 'express';
import { prisma } from '@/config/prisma';

const read = async (_userModel: string, req: Request, res: Response) => {
  const tmpResult = await prisma.admin.findFirst({
    where: {
      id: String(req.params.id),
      removed: false,
    },
  });

  if (!tmpResult) {
    return res.status(404).json({
      success: false,
      result: null,
      message: 'No document found',
    });
  }

  return res.status(200).json({
    success: true,
    result: {
      _id: tmpResult.id,
      id: tmpResult.id,
      enabled: tmpResult.enabled,
      email: tmpResult.email,
      name: tmpResult.name,
      surname: tmpResult.surname,
      photo: tmpResult.photo,
      role: tmpResult.role,
    },
    message: 'we found this document',
  });
};

module.exports = read;
export {};
