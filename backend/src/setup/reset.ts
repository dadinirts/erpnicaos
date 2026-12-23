const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '..', '.env') });
require('dotenv').config({ path: path.join(__dirname, '..', '..', '.env.local') });

import { prisma, connectDatabase } from '@/config/database';

async function deleteData() {
  try {
    await connectDatabase();
    await prisma.$transaction([
      prisma.pOSOrderItem.deleteMany(),
      prisma.pOSOrder.deleteMany(),
      prisma.pOSTable.deleteMany(),
      prisma.pOSShift.deleteMany(),
      prisma.pOSLoyalty.deleteMany(),
      prisma.pOS.deleteMany(),
      prisma.inventoryStock.deleteMany(),
      prisma.payment.deleteMany(),
      prisma.salesOrderItem.deleteMany(),
      prisma.salesOrder.deleteMany(),
      prisma.quoteItem.deleteMany(),
      prisma.quote.deleteMany(),
      prisma.invoiceItem.deleteMany(),
      prisma.invoice.deleteMany(),
      prisma.product.deleteMany(),
      prisma.productCategory.deleteMany(),
      prisma.client.deleteMany(),
      prisma.lead.deleteMany(),
      prisma.taxes.deleteMany(),
      prisma.paymentMode.deleteMany(),
      prisma.upload.deleteMany(),
      prisma.setting.deleteMany(),
      prisma.adminPassword.deleteMany(),
      prisma.admin.deleteMany(),
    ]);
    console.log('Database reset completed (all records removed).');
    await prisma.$disconnect();
    process.exit(0);
  } catch (error) {
    console.error('Reset failed:', error);
    await prisma.$disconnect().catch(() => {});
    process.exit(1);
  }
}

deleteData();
