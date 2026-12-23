const Joi = require('joi');
const { install, isInstalled, SetupError } = require('@/setup/installer');
const {
  isConnected,
  isConfigured,
  isValidDatabaseUrl,
  maskDatabaseUrl,
  connectDatabase,
} = require('@/config/database');

import type { Request, Response } from 'express';
import { prisma } from '@/config/prisma';

const DEFAULT_BRAND = {
  name: process.env.COMPANY_NAME || 'CACAO ERP',
  tagline: 'Sistema Integral ERP & CRM',
  primaryColor: '#0052A5',
  logoUrl: '',
};

const appInfo = { name: DEFAULT_BRAND.name, version: '1.0.0' };

const getBranding = async () => {
  try {
    const rows = await prisma.setting.findMany({
      where: {
        settingKey: {
          in: ['company_name', 'company_tagline', 'company_primary_color', 'company_logo'],
        },
        removed: false,
      },
    });
    const map: Record<string, string> = {};
    for (const r of rows) {
      if (typeof r.settingValue === 'string') {
        map[r.settingKey] = r.settingValue.trim();
      }
    }
    const rawName = map.company_name;
    const rawLogo = map.company_logo;
    const rawColor = map.company_primary_color;
    return {
      name:
        rawName && rawName !== 'COMPANY Name'
          ? rawName
          : DEFAULT_BRAND.name,
      tagline: map.company_tagline || DEFAULT_BRAND.tagline,
      primaryColor:
        rawColor && /^#[0-9a-fA-F]{6}$/.test(rawColor)
          ? rawColor
          : DEFAULT_BRAND.primaryColor,
      logoUrl:
        rawLogo && rawLogo !== 'public/uploads/setting/company-logo.png'
          ? rawLogo
          : '',
    };
  } catch {
    return DEFAULT_BRAND;
  }
};

const getDatabaseUrlSafe = () =>
  maskDatabaseUrl(process.env.DATABASE_URL || process.env.DATABASE);

const errorFor = (error: unknown) => {
  const err = error as { name?: string; message?: string };
  if (!error) return 'Unknown error.';
  if (err.message && err.message.includes('ECONNREFUSED')) {
    return 'Connection refused. Make sure PostgreSQL is running and reachable at DATABASE_URL.';
  }
  if (err.message && err.message.includes('Invalid DATABASE_URL')) {
    return 'Invalid DATABASE_URL. Use postgresql:// or postgres://.';
  }
  return err.message || 'Unexpected error.';
};

const setupStatus = async (_req: Request, res: Response) => {
  const configured = isConfigured();

  if (!configured) {
    return res.status(200).json({
      success: true,
      result: {
        installed: false,
        configured: false,
        connected: false,
        needsDatabaseUrl: true,
        connectionError: 'DATABASE_URL environment variable is not set.',
        app: appInfo,
      },
      message: 'PostgreSQL DATABASE_URL required',
    });
  }

  if (!isConnected()) {
    try {
      await connectDatabase();
    } catch (error: unknown) {
      return res.status(503).json({
        success: false,
        result: {
          installed: false,
          configured: true,
          connected: false,
          needsDatabaseUrl: false,
          connectionError: errorFor(error),
          databaseUrl: getDatabaseUrlSafe(),
          app: appInfo,
        },
        message: 'Cannot connect to PostgreSQL',
      });
    }
  }

  const installed = await isInstalled();
  const branding = await getBranding();
  return res.status(200).json({
    success: true,
    result: {
      installed,
      configured: true,
      connected: isConnected(),
      needsDatabaseUrl: false,
      connectionError: null,
      app: { name: branding.name, version: appInfo.version },
      branding,
    },
    message: 'Setup status',
  });
};

const schema = Joi.object({
  name: Joi.string().trim().min(1).max(120).required().messages({
    'string.empty': 'Full name is required.',
    'any.required': 'Full name is required.',
  }),
  email: Joi.string().email({ tlds: { allow: false } }).lowercase().trim().required().messages({
    'string.email': 'Please enter a valid email address.',
    'any.required': 'Email is required.',
  }),
  password: Joi.string()
    .min(8)
    .max(128)
    .pattern(/[a-z]/, 'lowercase')
    .pattern(/[0-9]/, 'number')
    .required()
    .messages({
      'string.pattern.name': 'Password must contain at least one {#name} character.',
      'string.min': 'Password must be at least 8 characters.',
      'any.required': 'Password is required.',
    }),
  confirmPassword: Joi.string().valid(Joi.ref('password')).required().messages({
    'any.only': 'Passwords do not match.',
    'any.required': 'Please confirm your password.',
  }),
  companyName: Joi.string().trim().max(160).allow(''),
  country: Joi.string().trim().max(80).allow(''),
  timezone: Joi.string().trim().max(80).allow(''),
  language: Joi.string().trim().max(20).allow(''),
  currency: Joi.string().trim().max(10).allow(''),
});

const statusByCode: Record<string, number> = { ALREADY_INSTALLED: 409, IN_PROGRESS: 409 };

const runSetup = async (req: Request, res: Response) => {
  const { error, value } = schema.validate(req.body, { abortEarly: false, stripUnknown: true });
  if (error) {
    return res.status(400).json({
      success: false,
      result: null,
      message: 'Invalid setup data.',
      errorMessage: error.details.map((d: { message: string }) => d.message).join('; '),
    });
  }

  if (!isConfigured()) {
    return res.status(503).json({
      success: false,
      result: null,
      configured: false,
      message:
        'DATABASE_URL environment variable is not set. Add it to backend/.env or Easypanel, then restart.',
    });
  }

  const databaseUrl = String(process.env.DATABASE_URL || process.env.DATABASE || '').trim();
  if (!isValidDatabaseUrl(databaseUrl)) {
    return res.status(503).json({
      success: false,
      result: null,
      configured: true,
      message: 'Invalid DATABASE_URL. Use postgresql:// or postgres://.',
    });
  }

  if (!isConnected()) {
    try {
      await connectDatabase();
    } catch (connErr: unknown) {
      return res.status(503).json({
        success: false,
        result: null,
        configured: true,
        connected: false,
        message: errorFor(connErr),
      });
    }
  }

  try {
    const result = await install(value);
    return res.status(200).json({
      success: true,
      result,
      message: `${DEFAULT_BRAND.name} installed successfully.`,
    });
  } catch (setupErr: unknown) {
    const err = setupErr as { code?: string; message?: string };
    if (setupErr instanceof SetupError || (err?.code && statusByCode[err.code])) {
      return res.status(statusByCode[err.code || ''] || 500).json({
        success: false,
        result: null,
        message: err.message || 'Setup failed.',
      });
    }
    return res.status(500).json({
      success: false,
      result: null,
      message: err?.message || 'Setup failed.',
    });
  }
};

module.exports = { setupStatus, runSetup };
export {};
