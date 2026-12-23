import fs from 'node:fs';
import path from 'node:path';
import bcrypt from 'bcryptjs';
import { PrismaClient } from '@prisma/client';
import { generate as uniqueId } from 'shortid';

const prisma = new PrismaClient();
const DEFAULT_SETTINGS_DIR = path.resolve(__dirname, '../src/setup/defaultSettings');

async function seedDefaultSettings(email: string, companyName?: string, currency?: string) {
  if (!fs.existsSync(DEFAULT_SETTINGS_DIR)) {
    console.warn(`Settings directory not found at ${DEFAULT_SETTINGS_DIR}`);
    return 0;
  }

  const overrides: Record<string, unknown> = {
    idurar_app_email: email,
    idurar_app_company_email: email,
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
  const email = String(process.env.ADMIN_EMAIL || 'admin@demo.com').trim().toLowerCase();
  const password = String(process.env.ADMIN_PASSWORD || 'admin123');
  const name = String(process.env.ADMIN_NAME || 'IDURAR');
  const surname = String(process.env.ADMIN_SURNAME || 'Admin');
  const companyName = process.env.COMPANY_NAME || 'ERPNICAOS';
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
  .catch((err) => {
    console.error('Seed failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
