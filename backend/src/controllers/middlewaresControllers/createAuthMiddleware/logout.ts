import type { Request, Response } from 'express';
import type { AuthenticatedRequest } from '@/types/common';
import { prisma } from '@/config/prisma';

const logout = async (req: Request, res: Response, _opts?: { userModel?: string }) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];
  const admin = (req as AuthenticatedRequest).admin as { id?: string; _id?: string } | undefined;
  const userId = admin?.id || admin?._id;

  if (userId) {
    const existing = await prisma.adminPassword.findFirst({
      where: { userId, removed: false },
    });
    if (existing) {
      const nextSessions = token
        ? existing.loggedSessions.filter((s) => s !== token)
        : [];
      await prisma.adminPassword.update({
        where: { id: existing.id },
        data: { loggedSessions: nextSessions },
      });
    }
  }

  return res.json({
    success: true,
    result: {},
    message: 'Successfully logout',
  });
};

module.exports = logout;
export {};
