const Joi = require('joi');
const authUser = require('./authUser');

import type { Request, Response } from 'express';
import { prisma } from '@/config/prisma';

const login = async (req: Request, res: Response, _opts?: { userModel?: string }) => {
  const { email, password } = req.body || {};

  const objectSchema = Joi.object({
    email: Joi.string()
      .email({ tlds: { allow: false } })
      .required(),
    password: Joi.string().required(),
  });

  const { error } = objectSchema.validate({ email, password });
  if (error) {
    return res.status(409).json({
      success: false,
      result: null,
      error,
      message: 'Invalid/Missing credentials.',
      errorMessage: error.message,
    });
  }

  const normalizedEmail = String(email).trim().toLowerCase();
  const user = await prisma.admin.findFirst({
    where: { email: normalizedEmail, removed: false },
  });

  if (!user) {
    return res.status(404).json({
      success: false,
      result: null,
      message: 'No account with this email has been registered.',
    });
  }

  const databasePassword = await prisma.adminPassword.findFirst({
    where: { userId: user.id, removed: false },
  });

  if (!user.enabled) {
    return res.status(409).json({
      success: false,
      result: null,
      message: 'Your account is disabled, contact your account administrator',
    });
  }

  return authUser(req, res, {
    user,
    databasePassword,
    password,
  });
};

module.exports = login;
export {};
