const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '..', '.env') });
require('dotenv').config({ path: path.join(__dirname, '..', '..', '.env.local') });

import { prisma, connectDatabase } from '@/config/database';
import { install, isInstalled } from './installer';

async function setupApp() {
  try {
    await connectDatabase();
    if (await isInstalled()) {
      console.log('Application is already installed. Skipping setup.');
      await prisma.$disconnect();
      process.exit(0);
    }

    const email = process.env.ADMIN_EMAIL || 'admin@cacaoerp.local';
    const password = process.env.ADMIN_PASSWORD || 'admin123';
    const name = process.env.ADMIN_NAME || 'Admin';
    const surname = process.env.ADMIN_SURNAME || 'Principal';

    const result = await install({
      name,
      surname,
      email,
      password,
      companyName: process.env.COMPANY_NAME || 'CACAO ERP',
      currency: process.env.DEFAULT_CURRENCY || 'USD',
    });

    console.log(
      `Setup completed successfully. Admin ID: ${result.adminId}, Settings: ${result.settingsCount}`
    );
    await prisma.$disconnect();
    process.exit(0);
  } catch (error) {
    console.error('Setup failed:', error);
    await prisma.$disconnect().catch(() => {});
    process.exit(1);
  }
}

setupApp();
