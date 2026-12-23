const Joi = require('joi');
const crypto = require('crypto');
const checkAndCorrectURL = require('./checkAndCorrectURL');
const sendMail = require('./sendMail');
const { useAppSettings } = require('@/settings');

import type { Request, Response } from 'express';
import { prisma } from '@/config/prisma';

const RESET_TOKEN_TTL_MS = 15 * 60 * 1000;

const RESET_REQUESTED_RESPONSE = {
  success: true,
  result: null,
  message: 'Check your email inbox, to reset your password',
};

const respondResetRequested = (res: Response) => res.status(200).json(RESET_REQUESTED_RESPONSE);

const forgetPassword = async (req: Request, res: Response, _opts?: { userModel?: string }) => {
  const { email } = req.body || {};

  const objectSchema = Joi.object({
    email: Joi.string()
      .email({ tlds: { allow: false } })
      .required(),
  });

  const { error } = objectSchema.validate({ email });
  if (error) {
    return res.status(409).json({
      success: false,
      result: null,
      error,
      message: 'Invalid email.',
      errorMessage: error.message,
    });
  }

  const normalizedEmail = String(email).trim().toLowerCase();
  const user = await prisma.admin.findFirst({
    where: { email: normalizedEmail, removed: false },
  });

  if (!user) return respondResetRequested(res);

  const resetToken = crypto.randomBytes(32).toString('hex');
  const resetTokenExpires = new Date(Date.now() + RESET_TOKEN_TTL_MS);

  const updated = await prisma.adminPassword.updateMany({
    where: { userId: user.id, removed: false },
    data: { resetToken, resetTokenExpires },
  });

  if (updated.count < 1) return respondResetRequested(res);

  const settings = useAppSettings();
  const brandName = process.env.COMPANY_NAME || 'CACAO ERP';
  const fromEmail = settings['app_email'] || process.env.ADMIN_EMAIL || 'noreply@cacaoerp.local';
  const baseUrl = settings['app_base_url'] || process.env.CORS_ORIGIN || 'http://localhost:3000';
  const url = checkAndCorrectURL(baseUrl);
  const link = `${url}/resetpassword/${user.id}/${resetToken}`;

  try {
    await sendMail({
      email: normalizedEmail,
      name: user.name,
      link,
      subject: `Reset your password | ${brandName}`,
      fromEmail,
      brandName,
      type: 'passwordVerfication',
    });
  } catch (error: unknown) {
    const err = error as { message?: string };
    console.error(`Failed to send password reset email: ${err?.message}`);
  }

  return respondResetRequested(res);
};

module.exports = forgetPassword;
export {};
