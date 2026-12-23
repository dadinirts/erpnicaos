import fs from 'node:fs';
import path from 'node:path';
import type { Response } from 'express';
import { Resend } from 'resend';
import { prisma } from '@/config/prisma';
import { getDownloadDir } from '@/config/uploads';
import { withMongoCompat } from '@/utils/serialize';

const pdfController = require('@/controllers/pdfController');
const {
  SendInvoice,
  SendQuote,
  SendOffer,
  SendPaymentReceipt,
} = require('@/emailTemplate/SendEmailTemplate');

type MailableEntity = 'invoice' | 'quote' | 'payment' | 'salesOrder';

async function loadBrandAndSender() {
  const rows = await prisma.setting.findMany({
    where: {
      settingKey: { in: ['company_name', 'app_email', 'app_company_email', 'company_email'] },
      removed: false,
    },
  });
  const map: Record<string, string> = {};
  for (const r of rows) {
    if (typeof r.settingValue === 'string' && r.settingValue.trim()) {
      map[r.settingKey] = r.settingValue.trim();
    }
  }
  const rawName = map.company_name;
  const brandName =
    rawName && rawName !== 'COMPANY Name'
      ? rawName
      : process.env.COMPANY_NAME || 'CACAO ERP';
  const fromEmail =
    map.app_email ||
    map.app_company_email ||
    map.company_email ||
    process.env.ADMIN_EMAIL ||
    'noreply@cacaoerp.local';
  return { brandName, fromEmail };
}

export async function sendDocumentEmail({
  entity,
  id,
  res,
}: {
  entity: MailableEntity;
  id?: string;
  res: Response;
}) {
  if (!id || typeof id !== 'string') {
    return res.status(400).json({
      success: false,
      result: null,
      message: 'Document ID is required.',
    });
  }

  const resendApiKey = process.env.RESEND_API?.trim();
  if (!resendApiKey) {
    return res.status(400).json({
      success: false,
      result: null,
      message: 'Email service is not configured. Set RESEND_API in server environment variables.',
    });
  }

  let record: any = null;
  let pdfModelName: string | null = null;
  let subjectPrefix = 'Document';
  let renderHtml = SendInvoice;

  if (entity === 'invoice') {
    record = await prisma.invoice.findFirst({
      where: { id, removed: false },
      include: { client: true, items: { include: { product: true } } },
    });
    pdfModelName = 'Invoice';
    subjectPrefix = 'Invoice';
    renderHtml = SendInvoice;
  } else if (entity === 'quote') {
    record = await prisma.quote.findFirst({
      where: { id, removed: false },
      include: { client: true, items: { include: { product: true } } },
    });
    pdfModelName = 'Quote';
    subjectPrefix = 'Quote';
    renderHtml = SendQuote;
  } else if (entity === 'payment') {
    record = await prisma.payment.findFirst({
      where: { id, removed: false },
      include: { client: true, invoice: true, paymentMode: true },
    });
    pdfModelName = 'Payment';
    subjectPrefix = 'Payment Receipt';
    renderHtml = SendPaymentReceipt;
  } else if (entity === 'salesOrder') {
    record = await prisma.salesOrder.findFirst({
      where: { id, removed: false },
      include: { client: true, items: { include: { product: true } } },
    });
    pdfModelName = null;
    subjectPrefix = 'Sales Order';
    renderHtml = SendOffer;
  }

  if (!record) {
    return res.status(404).json({
      success: false,
      result: null,
      message: `${subjectPrefix} not found.`,
    });
  }

  const recipientEmail = record.client?.email?.trim();
  if (!recipientEmail) {
    return res.status(400).json({
      success: false,
      result: null,
      message: 'Client does not have an email address configured.',
    });
  }

  const { brandName, fromEmail } = await loadBrandAndSender();
  const docLabel = `${subjectPrefix} #${record.number}/${record.year}`;
  const title = `${docLabel} - ${brandName}`;
  const html = renderHtml({
    title,
    name: record.client?.name || 'Customer',
    brandName,
    time: new Date().toISOString().slice(0, 10),
  });

  const attachments: Array<{ filename: string; content: Buffer }> = [];
  if (pdfModelName) {
    const folderPath = pdfModelName.toLowerCase();
    const filename = `${folderPath}-${record.id}.pdf`;
    const targetLocation = path.join(getDownloadDir(folderPath), filename);
    if (!fs.existsSync(targetLocation)) {
      await pdfController.generatePdf(
        pdfModelName,
        { filename: folderPath, format: 'A4', targetLocation },
        withMongoCompat(record)
      );
    }
    if (fs.existsSync(targetLocation)) {
      attachments.push({
        filename,
        content: fs.readFileSync(targetLocation),
      });
    }
  }

  const resend = new Resend(resendApiKey);
  const { data, error } = await resend.emails.send({
    from: fromEmail,
    to: recipientEmail,
    subject: title,
    html,
    ...(attachments.length > 0 ? { attachments } : {}),
  });

  if (error) {
    return res.status(502).json({
      success: false,
      result: null,
      message: error.message || 'Failed to send email.',
    });
  }

  return res.status(200).json({
    success: true,
    result: data,
    message: `${subjectPrefix} email sent successfully.`,
  });
}
