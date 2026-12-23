const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const Joi = require('joi');

import type { Request, Response } from 'express';
import { prisma } from '@/config/prisma';

const resetPassword = async (req: Request, res: Response, _opts?: { userModel?: string }) => {
  const { password, userId, resetToken } = req.body || {};

  const objectSchema = Joi.object({
    password: Joi.string().min(8).required(),
    userId: Joi.string().min(10).required(),
    resetToken: Joi.string().required(),
  });

  const { error } = objectSchema.validate({ password, userId, resetToken });
  if (error) {
    return res.status(409).json({
      success: false,
      result: null,
      error,
      message: 'Invalid reset password object',
      errorMessage: error.message,
    });
  }

  const [databasePassword, user] = await Promise.all([
    prisma.adminPassword.findFirst({ where: { userId, removed: false } }),
    prisma.admin.findFirst({ where: { id: userId, removed: false } }),
  ]);

  if (!databasePassword || !user) {
    return res.status(404).json({
      success: false,
      result: null,
      message: 'No account with this email has been registered.',
    });
  }

  if (!user.enabled) {
    return res.status(409).json({
      success: false,
      result: null,
      message: 'Your account is disabled, contact your account administrator',
    });
  }

  const storedToken = databasePassword.resetToken;
  const tokenMatches =
    typeof storedToken === 'string' &&
    /^[0-9a-f]{64}$/.test(storedToken) &&
    /^[0-9a-f]{64}$/.test(resetToken) &&
    crypto.timingSafeEqual(Buffer.from(storedToken, 'hex'), Buffer.from(resetToken, 'hex'));

  const tokenExpiresAt = databasePassword.resetTokenExpires
    ? new Date(databasePassword.resetTokenExpires).getTime()
    : Number.NaN;
  const tokenExpired = !Number.isFinite(tokenExpiresAt) || tokenExpiresAt <= Date.now();

  if (!tokenMatches || tokenExpired) {
    return res.status(403).json({
      success: false,
      result: null,
      message: 'Invalid or expired reset token',
    });
  }

  const salt = crypto.randomBytes(16).toString('hex');
  const hashedPassword = bcrypt.hashSync(salt + password);
  const nextVersion = (databasePassword.sessionVersion ?? 0) + 1;

  const token = jwt.sign(
    { id: userId, sessionVersion: nextVersion },
    process.env.JWT_SECRET,
    { expiresIn: '24h' }
  );

  const updated = await prisma.adminPassword.updateMany({
    where: {
      userId,
      removed: false,
      resetToken,
      resetTokenExpires: { gt: new Date() },
    },
    data: {
      password: hashedPassword,
      salt,
      emailVerified: true,
      loggedSessions: [token],
      sessionVersion: nextVersion,
      resetToken: null,
      resetTokenExpires: null,
    },
  });

  if (updated.count < 1) {
    return res.status(403).json({
      success: false,
      result: null,
      message: 'Invalid or expired reset token',
    });
  }

  return res.status(200).json({
    success: true,
    result: {
      _id: user.id,
      id: user.id,
      name: user.name,
      surname: user.surname,
      role: user.role,
      email: user.email,
      photo: user.photo,
      token,
      maxAge: req.body?.remember ? 365 : null,
    },
    message: 'Successfully resetPassword user',
  });
};

module.exports = resetPassword;
export {};
