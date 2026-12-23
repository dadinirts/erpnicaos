const jwt = require('jsonwebtoken');

import type { Request, Response, NextFunction } from 'express';
import type { AuthenticatedRequest } from '@/types/common';
import { prisma } from '@/config/prisma';
import { withMongoCompat } from '@/utils/serialize';

const isValidAuthToken = async (
  req: Request,
  res: Response,
  next: NextFunction,
  { userModel = 'Admin', jwtSecret = 'JWT_SECRET' }: { userModel?: string; jwtSecret?: string }
) => {
  try {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];

    if (!token) {
      return res.status(401).json({
        success: false,
        result: null,
        message: 'No authentication token, authorization denied.',
        jwtExpired: true,
      });
    }

    const verified = jwt.verify(token, process.env[jwtSecret]) as {
      id: string;
      sessionVersion?: number;
    };

    if (!verified?.id) {
      return res.status(401).json({
        success: false,
        result: null,
        message: 'Token verification failed, authorization denied.',
        jwtExpired: true,
      });
    }

    const [user, userPassword] = await Promise.all([
      prisma.admin.findFirst({ where: { id: verified.id, removed: false } }),
      prisma.adminPassword.findFirst({ where: { userId: verified.id, removed: false } }),
    ]);

    if (!user) {
      return res.status(401).json({
        success: false,
        result: null,
        message: "User doesn't exist, authorization denied.",
        jwtExpired: true,
      });
    }

    if (!userPassword) {
      return res.status(401).json({
        success: false,
        result: null,
        message: 'User is already logged out, authorization denied.',
        jwtExpired: true,
      });
    }

    const sessionVersion = userPassword.sessionVersion ?? 0;
    const tokenSessionVersion = verified.sessionVersion ?? 0;

    if (
      !userPassword.loggedSessions.includes(token) ||
      tokenSessionVersion !== sessionVersion
    ) {
      return res.status(401).json({
        success: false,
        result: null,
        message: 'User is already logged out, authorization denied.',
        jwtExpired: true,
      });
    }

    const reqUserName = userModel.toLowerCase();
    (req as unknown as Record<string, unknown>)[reqUserName] = withMongoCompat(user);
    (req as AuthenticatedRequest).admin = withMongoCompat(user) as any;
    next();
  } catch (error: unknown) {
    const err = error as { name?: string; message?: string };
    return res.status(503).json({
      success: false,
      result: null,
      message: err?.message || 'Authorization error',
      error: err,
      controller: 'isValidAuthToken',
    });
  }
};

module.exports = isValidAuthToken;
export {};
