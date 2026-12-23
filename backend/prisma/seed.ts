import fs from 'node:fs';
import path from 'node:path';
import bcrypt from 'bcryptjs';
import { PrismaClient } from '@prisma/client';
import { generate as uniqueId } from 'shortid';

const prisma = new PrismaClient();
const DEFAULT_SETTINGS_DIR = path.resolve(__dirname, '../src/setup/defaultSettings');

const LEGACY_APP_KEY_MAP: Record<string, string> = {
  idurar_app_date_format: 'app_date_format',
  idurar_app_language: 'app_language',
  idurar_app_country: 'app_country',
  idurar_app_timezone: 'app_timezone',
  idurar_app_email: 'app_email',
  idurar_app_company_email: 'app_company_email',
  idurar_app_has_mutli_branch: 'app_has_multi_branch',
  idurar_app_has_multi_branch: 'app_has_multi_branch',
  idurar_app_industry: 'app_industry',
  idurar_app_early_access: 'app_early_access',
};

async function migrateLegacySettings(companyName: string) {
  let migrated = 0;

  // Migrate legacy app setting keys to neutral app_* keys
  for (const [oldKey, newKey] of Object.entries(LEGACY_APP_KEY_MAP)) {
    const oldRow = await prisma.setting.findUnique({ where: { settingKey: oldKey } });
    if (!oldRow) continue;

    const newRow = await prisma.setting.findUnique({ where: { settingKey: newKey } });
    if (!newRow) {
      await prisma.setting.create({
        data: {
          settingCategory: oldRow.settingCategory,
          settingKey: newKey,
          settingValue: oldRow.settingValue as any,
          valueType: oldRow.valueType,
          isPrivate: oldRow.isPrivate,
          isCoreSetting: oldRow.isCoreSetting,
        },
      });
    } else if (newRow.settingValue === null && oldRow.settingValue !== null) {
      await prisma.setting.update({
        where: { settingKey: newKey },
        data: { settingValue: oldRow.settingValue as any },
      });
    }

    await prisma.setting.delete({ where: { settingKey: oldKey } });
    migrated++;
  }

  // Update placeholder company_name only if still default/legacy placeholder
  const nameRow = await prisma.setting.findUnique({ where: { settingKey: 'company_name' } });
  if (
    nameRow &&
    (nameRow.settingValue === 'COMPANY Name' ||
      nameRow.settingValue === 'ERPNICAOS' ||
      nameRow.settingValue === null ||
      nameRow.settingValue === '')
  ) {
    await prisma.setting.update({
      where: { settingKey: 'company_name' },
      data: { settingValue: companyName as any },
    });
  }

  // Clear broken legacy placeholder logo/icon paths
  for (const key of ['company_logo', 'company_icon']) {
    const row = await prisma.setting.findUnique({ where: { settingKey: key } });
    if (row && row.settingValue === 'public/uploads/setting/company-logo.png') {
      await prisma.setting.update({
        where: { settingKey: key },
        data: { settingValue: '' as any },
      });
    }
  }

  return migrated;
}

async function seedDefaultSettings(email: string, companyName?: string, currency?: string) {
  if (!fs.existsSync(DEFAULT_SETTINGS_DIR)) {
    console.warn(`Settings directory not found at ${DEFAULT_SETTINGS_DIR}`);
    return 0;
  }

  const overrides: Record<string, unknown> = {
    app_email: email,
    app_company_email: email,
  };
  if (companyName) overrides.company_name = companyName;
  if (currency) overrides.default_currency_code = currency;

  const files = fs.readdirSync(DEFAULT_SETTINGS_DIR).filter((f) => f.endsWith('.json'));
  let count = 0;

  for (const file of files) {
    const raw = fs.readFileSync(path.join(DEFAULT_SETTINGS_DIR, file), 'utf-8');
    const items = JSON.parse(raw);
    if (!Array.isArray(items)) continue;

    for (const item of items) {
      if (!item?.settingKey) continue;
      const key = String(item.settingKey).toLowerCase();
      const val = overrides[key] !== undefined ? overrides[key] : item.settingValue ?? null;

      await prisma.setting.upsert({
        where: { settingKey: key },
        update: {},
        create: {
          settingCategory: String(item.settingCategory || 'app_settings').toLowerCase(),
          settingKey: key,
          settingValue: val as any,
          valueType: String(item.valueType || 'String'),
          isPrivate: Boolean(item.isPrivate),
          isCoreSetting: Boolean(item.isCoreSetting),
        },
      });
      count++;
    }
  }

  return count;
}

async function main() {
  const email = String(process.env.ADMIN_EMAIL || 'admin@cacaoerp.local').trim().toLowerCase();
  const password = String(process.env.ADMIN_PASSWORD || 'admin123');
  const name = String(process.env.ADMIN_NAME || 'Admin');
  const surname = String(process.env.ADMIN_SURNAME || 'Principal');
  const companyName = process.env.COMPANY_NAME || 'CACAO ERP';
  const currency = process.env.DEFAULT_CURRENCY || 'USD';

  console.log('Running idempotent PostgreSQL seed...');

  let admin = await prisma.admin.findUnique({ where: { email } });
  if (!admin) {
    admin = await prisma.admin.create({
      data: {
        email,
        name,
        surname,
        enabled: true,
        role: 'owner',
      },
    });
    const salt = uniqueId();
    const passwordHash = bcrypt.hashSync(salt + password);
    await prisma.adminPassword.create({
      data: {
        userId: admin.id,
        password: passwordHash,
        salt,
        emailVerified: true,
      },
    });
    console.log(`Created initial admin: ${email}`);
  } else {
    console.log(`Admin already exists: ${email}`);
  }

  const migratedCount = await migrateLegacySettings(companyName);
  if (migratedCount > 0) {
    console.log(`Migrated ${migratedCount} legacy setting keys.`);
  }

  const settingsCount = await seedDefaultSettings(email, companyName, currency);
  console.log(`Ensured ${settingsCount} default settings.`);

  const taxCount = await prisma.taxes.count({ where: { removed: false } });
  if (taxCount === 0) {
    await prisma.taxes.create({
      data: {
        taxName: 'IVA 15%',
        taxValue: 15,
        isDefault: true,
        enabled: true,
      },
    });
    console.log('Created default tax: IVA 15%');
  }

  const paymentModeCount = await prisma.paymentMode.count({ where: { removed: false } });
  if (paymentModeCount === 0) {
    await prisma.paymentMode.create({
      data: {
        name: 'Efectivo / Transferencia',
        description: 'Modo de pago predeterminado',
        isDefault: true,
        enabled: true,
      },
    });
    console.log('Created default payment mode.');
  }

  console.log('Seed completed.');
}

main()
  .catch((error) => {
    console.error('Seed failed:', error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
