import type { Request, Response } from 'express';
import { prisma } from '@/config/prisma';

const updateProfile = async (userModel: string, req: Request, res: Response) => {
  const reqUserName = userModel.toLowerCase();
  const userProfile = (req as unknown as Record<string, unknown>)[reqUserName] as {
    _id: string;
    id?: string;
    email: string;
  };
  const userId = userProfile.id || userProfile._id;

  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  const isDemo = process.env.DEMO === 'true';
  if (isDemo || userProfile.email === 'admin@demo.com') {
    return res.status(403).json({
      success: false,
      result: null,
      message: "you couldn't update demo informations",
    });
  }

  const updates: Record<string, unknown> = {
    email: req.body.email ? String(req.body.email).trim().toLowerCase() : undefined,
    name: req.body.name,
    surname: req.body.surname,
  };
  if (req.body.photo) {
    updates.photo = req.body.photo;
  }

  const existing = await prisma.admin.findFirst({
    where: { id: userId, removed: false },
  });
  if (!existing) {
    return res.status(404).json({
      success: false,
      result: null,
      message: `No profile found by this id: ${userId}`,
    });
  }

  const result = await prisma.admin.update({
    where: { id: userId },
    data: updates,
  });

  return res.status(200).json({
    success: true,
    result: {
      _id: result.id,
      id: result.id,
      enabled: result.enabled,
      email: result.email,
      name: result.name,
      surname: result.surname,
      photo: result.photo,
      role: result.role,
      token,
    },
    message: `we update this profile by this id: ${userId}`,
  });
};

module.exports = updateProfile;
export {};
