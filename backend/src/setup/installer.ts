const fs = require('fs');
const path = require('path');
const { globSync } = require('glob');
const bcrypt = require('bcryptjs');
const { generate: uniqueId } = require('shortid');
import { prisma } from '@/config/prisma';

const SETTINGS_DIR = path.resolve(__dirname, 'defaultSettings');

class SetupError extends Error {
  code: string;
  constructor(code: string, message: string) {
    super(message);
    this.name = 'SetupError';
    this.code = code;
  }
}

const isInstalled = async () => (await prisma.admin.count({ where: { removed: false } })) > 0;

function loadDefaultSettings(
  overrides: Record<string, unknown> = {},
  settingsDir: string = SETTINGS_DIR
) {
  const files = globSync('**/*.json', { cwd: settingsDir, absolute: true });
  if (files.length === 0) {
    throw new SetupError('SETTINGS_DIR_MISSING', `No default settings files found in ${settingsDir}.`);
  }

  const settings: Array<{
    settingCategory: string;
    settingKey: string;
    settingValue: unknown;
    valueType: string;
    isPrivate: boolean;
    isCoreSetting: boolean;
  }> = [];

  for (const file of files) {
    let content: unknown;
    try {
      content = JSON.parse(fs.readFileSync(file, 'utf-8'));
    } catch (error: unknown) {
      const err = error as { message?: string };
      throw new SetupError('SETTINGS_UNREADABLE', `Cannot read ${path.basename(file)}: ${err?.message}`);
    }
    const items = Array.isArray(content) ? content : [];
    for (const item of items) {
      if (!item || !item.settingKey) {
        throw new SetupError('SETTINGS_INVALID_KEY', `${path.basename(file)} has an item without settingKey.`);
      }
      const key = String(item.settingKey).toLowerCase();
      const value = overrides[key] !== undefined ? overrides[key] : item.settingValue;
      settings.push({
        settingCategory: String(item.settingCategory || 'app_settings').toLowerCase(),
        settingKey: key,
        settingValue: value ?? null,
        valueType: String(item.valueType || 'String'),
        isPrivate: Boolean(item.isPrivate),
        isCoreSetting: Boolean(item.isCoreSetting),
      });
    }
  }

  if (settings.length === 0) {
    throw new SetupError('SETTINGS_MISSING', 'No default settings found to seed.');
  }
  return settings;
}

interface InstallInput {
  name: string;
  email: string;
  password: string;
  language?: string;
  timezone?: string;
  country?: string;
  companyName?: string;
  currency?: string;
  surname?: string;
}

async function install(
  {
    name,
    email,
    password,
    language = 'en_us',
    timezone,
    country,
    companyName,
    currency,
    surname,
  }: InstallInput,
  { settingsDir = SETTINGS_DIR }: { settingsDir?: string } = {}
) {
  const normalizedEmail = String(email).trim().toLowerCase();
  const settingData = loadDefaultSettings(
    {
      idurar_app_email: normalizedEmail,
      idurar_app_company_email: normalizedEmail,
      idurar_app_timezone: timezone || undefined,
      idurar_app_country: country || undefined,
      idurar_app_language: language || 'en_us',
      company_name: companyName || undefined,
      default_currency_code: currency || undefined,
    },
    settingsDir
  );

  const result = await prisma.$transaction(async (tx) => {
    const existingAdminCount = await tx.admin.count({ where: { removed: false } });
    if (existingAdminCount > 0) {
      throw new SetupError('ALREADY_INSTALLED', 'Application is already installed.');
    }

    const salt = uniqueId();
    const passwordHash = bcrypt.hashSync(salt + password);

    const admin = await tx.admin.create({
      data: {
        email: normalizedEmail,
        name: String(name).trim(),
        surname: surname ? String(surname).trim() : null,
        enabled: true,
        role: 'owner',
      },
    });

    await tx.adminPassword.create({
      data: {
        userId: admin.id,
        password: passwordHash,
        salt,
        emailVerified: true,
      },
    });

    let settingsCount = 0;
    for (const s of settingData) {
      await tx.setting.upsert({
        where: { settingKey: s.settingKey },
        update: {
          settingCategory: s.settingCategory,
          settingValue: s.settingValue as any,
          valueType: s.valueType,
          isPrivate: s.isPrivate,
          isCoreSetting: s.isCoreSetting,
        },
        create: {
          settingCategory: s.settingCategory,
          settingKey: s.settingKey,
          settingValue: s.settingValue as any,
          valueType: s.valueType,
          isPrivate: s.isPrivate,
          isCoreSetting: s.isCoreSetting,
        },
      });
      settingsCount++;
    }

    const taxCount = await tx.taxes.count({ where: { removed: false } });
    if (taxCount === 0) {
      await tx.taxes.create({
        data: { taxName: 'Tax 0%', taxValue: 0, isDefault: true, enabled: true },
      });
    }

    const paymentModeCount = await tx.paymentMode.count({ where: { removed: false } });
    if (paymentModeCount === 0) {
      await tx.paymentMode.create({
        data: {
          name: 'Default Payment',
          description: 'Default payment mode (Cash / Bank)',
          isDefault: true,
          enabled: true,
        },
      });
    }

    return { adminId: admin.id, settingsCount };
  });

  return result;
}

module.exports = { install, isInstalled, loadDefaultSettings, SetupError };
export { install, isInstalled, loadDefaultSettings, SetupError };
