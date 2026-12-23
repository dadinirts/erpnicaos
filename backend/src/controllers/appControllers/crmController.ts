import Joi from 'joi';
import type { Request, Response } from 'express';
import type { AuthenticatedRequest } from '@/types/common';
import { prisma } from '@/config/prisma';
import { withMongoCompat } from '@/utils/serialize';

const VALID_STAGES = new Set([
  'new',
  'contacted',
  'qualified',
  'proposal',
  'negotiation',
  'won',
  'lost',
  'reached',
  'interested',
  'not interested',
]);

const getAdminId = (req: Request): string | null => {
  const admin = (req as AuthenticatedRequest).admin as { id?: string; _id?: string } | undefined;
  return admin?.id || admin?._id || null;
};

export const updateLeadStage = async (req: Request, res: Response) => {
  const leadId = String(req.params.id);
  const { status, score, estimatedValue } = req.body || {};

  if (!status || !VALID_STAGES.has(String(status))) {
    return res.status(400).json({
      success: false,
      result: null,
      message: 'Invalid lead stage.',
    });
  }

  const existing = await prisma.lead.findFirst({ where: { id: leadId, removed: false } });
  if (!existing) {
    return res.status(404).json({ success: false, result: null, message: 'Lead not found.' });
  }

  const adminId = getAdminId(req);
  const data: Record<string, unknown> = { status: String(status) };
  if (score !== undefined && Number.isFinite(Number(score))) {
    data.score = Math.min(100, Math.max(0, Math.round(Number(score))));
  }
  if (estimatedValue !== undefined && Number.isFinite(Number(estimatedValue))) {
    data.estimatedValue = Math.max(0, Number(estimatedValue));
  }

  const updated = await prisma.$transaction(async (tx) => {
    const lead = await tx.lead.update({ where: { id: leadId }, data: data as any });
    if (existing.status !== status) {
      await tx.crmActivity.create({
        data: {
          entityType: 'lead',
          entityId: leadId,
          type: 'note',
          title: `Cambio de etapa: ${existing.status} → ${status}`,
          content: 'Actualizado desde el Pipeline CRM.',
          createdById: adminId,
        },
      });
    }
    return lead;
  });

  return res.status(200).json({
    success: true,
    result: withMongoCompat(updated),
    message: 'Lead stage updated.',
  });
};

export const convertLeadToClient = async (req: Request, res: Response) => {
  const leadId = String(req.params.id);
  const lead = await prisma.lead.findFirst({ where: { id: leadId, removed: false } });
  if (!lead) {
    return res.status(404).json({ success: false, result: null, message: 'Lead not found.' });
  }

  if (lead.convertedClientId) {
    const existingClient = await prisma.client.findFirst({
      where: { id: lead.convertedClientId, removed: false },
    });
    if (existingClient) {
      return res.status(200).json({
        success: true,
        result: { lead: withMongoCompat(lead), client: withMongoCompat(existingClient), alreadyConverted: true },
        message: 'Lead was already converted to a client.',
      });
    }
  }

  const adminId = getAdminId(req);
  const fullName = `${lead.firstName} ${lead.lastName}`.trim() || lead.company || 'Cliente';

  const { client, updatedLead } = await prisma.$transaction(async (tx) => {
    const createdClient = await tx.client.create({
      data: {
        name: fullName,
        company: lead.company || null,
        email: lead.email || null,
        phone: lead.phone || null,
        address: lead.address || null,
        country: lead.country || null,
        notes: lead.notes || null,
        tags: lead.tags || [],
        segment: lead.estimatedValue >= 5000 ? 'vip' : 'regular',
        enabled: true,
        createdById: adminId,
      },
    });

    const nextLead = await tx.lead.update({
      where: { id: lead.id },
      data: {
        status: 'won',
        convertedClientId: createdClient.id,
        convertedAt: new Date(),
      },
    });

    await tx.crmActivity.createMany({
      data: [
        {
          entityType: 'lead',
          entityId: lead.id,
          type: 'note',
          title: 'Lead convertido a Cliente',
          content: `Se creó el cliente "${createdClient.name}" en el CRM.`,
          createdById: adminId,
        },
        {
          entityType: 'client',
          entityId: createdClient.id,
          type: 'note',
          title: 'Origen: Lead convertido',
          content: `Convertido desde oportunidad "${fullName}" (Valor estimado: ${lead.estimatedValue || 0}).`,
          createdById: adminId,
        },
      ],
    });

    return { client: createdClient, updatedLead: nextLead };
  });

  return res.status(200).json({
    success: true,
    result: { lead: withMongoCompat(updatedLead), client: withMongoCompat(client) },
    message: 'Lead converted to client successfully.',
  });
};

export const getClientProfile360 = async (req: Request, res: Response) => {
  const clientId = String(req.params.id);
  const client = await prisma.client.findFirst({ where: { id: clientId, removed: false } });
  if (!client) {
    return res.status(404).json({ success: false, result: null, message: 'Client not found.' });
  }

  const [invoices, quotes, salesOrders, payments, activities] = await Promise.all([
    prisma.invoice.findMany({
      where: { clientId, removed: false },
      orderBy: { created: 'desc' },
      take: 30,
    }),
    prisma.quote.findMany({
      where: { clientId, removed: false },
      orderBy: { created: 'desc' },
      take: 30,
    }),
    prisma.salesOrder.findMany({
      where: { clientId, removed: false },
      orderBy: { created: 'desc' },
      take: 30,
    }),
    prisma.payment.findMany({
      where: { clientId, removed: false },
      orderBy: { date: 'desc' },
      take: 30,
    }),
    prisma.crmActivity.findMany({
      where: { entityType: 'client', entityId: clientId, removed: false },
      orderBy: { created: 'desc' },
      take: 50,
    }),
  ]);

  const totalInvoiced = invoices.reduce((acc, inv) => acc + (inv.total || 0), 0);
  const totalPaid = payments.reduce((acc, p) => acc + (p.amount || 0), 0);
  const totalPending = Math.max(0, totalInvoiced - totalPaid);

  return res.status(200).json({
    success: true,
    result: {
      client: withMongoCompat(client),
      stats: {
        totalInvoiced,
        totalPaid,
        totalPending,
        invoiceCount: invoices.length,
        quoteCount: quotes.length,
        orderCount: salesOrders.length,
        paymentCount: payments.length,
      },
      invoices: withMongoCompat(invoices),
      quotes: withMongoCompat(quotes),
      salesOrders: withMongoCompat(salesOrders),
      payments: withMongoCompat(payments),
      activities: withMongoCompat(activities),
    },
  });
};

const activitySchema = Joi.object({
  entityType: Joi.string().valid('lead', 'client').required(),
  entityId: Joi.string().trim().required(),
  type: Joi.string().valid('note', 'call', 'meeting', 'email', 'task', 'whatsapp').default('note'),
  title: Joi.string().trim().min(1).max(200).required(),
  content: Joi.string().max(4000).allow('', null),
  dueDate: Joi.date().iso().allow(null, ''),
});

export const listActivities = async (req: Request, res: Response) => {
  const where: Record<string, unknown> = { removed: false };
  if (req.query?.entityType) where.entityType = String(req.query.entityType);
  if (req.query?.entityId) where.entityId = String(req.query.entityId);

  const rows = await prisma.crmActivity.findMany({
    where,
    orderBy: { created: 'desc' },
    take: Math.min(100, Number(req.query?.limit) || 50),
  });

  return res.status(200).json({
    success: true,
    result: withMongoCompat(rows),
  });
};

export const createActivity = async (req: Request, res: Response) => {
  const { error, value } = activitySchema.validate(req.body || {});
  if (error) {
    return res.status(400).json({
      success: false,
      result: null,
      message: error.details[0]?.message,
    });
  }

  const created = await prisma.crmActivity.create({
    data: {
      entityType: value.entityType,
      entityId: value.entityId,
      type: value.type,
      title: value.title,
      content: value.content || null,
      dueDate: value.dueDate ? new Date(value.dueDate) : null,
      createdById: getAdminId(req),
    },
  });

  return res.status(201).json({
    success: true,
    result: withMongoCompat(created),
    message: 'Activity recorded.',
  });
};

export const updateActivity = async (req: Request, res: Response) => {
  const id = String(req.params.id);
  const existing = await prisma.crmActivity.findFirst({ where: { id, removed: false } });
  if (!existing) {
    return res.status(404).json({ success: false, result: null, message: 'Activity not found.' });
  }

  const body = req.body || {};
  const data: Record<string, unknown> = {};
  if (body.title !== undefined) data.title = String(body.title).trim();
  if (body.content !== undefined) data.content = body.content ? String(body.content) : null;
  if (body.completed !== undefined) {
    data.completed = Boolean(body.completed);
    data.completedAt = body.completed ? new Date() : null;
  }
  if (body.dueDate !== undefined) data.dueDate = body.dueDate ? new Date(body.dueDate) : null;

  const updated = await prisma.crmActivity.update({ where: { id }, data: data as any });
  return res.status(200).json({
    success: true,
    result: withMongoCompat(updated),
    message: 'Activity updated.',
  });
};

export const deleteActivity = async (req: Request, res: Response) => {
  const id = String(req.params.id);
  const existing = await prisma.crmActivity.findFirst({ where: { id, removed: false } });
  if (!existing) {
    return res.status(404).json({ success: false, result: null, message: 'Activity not found.' });
  }
  await prisma.crmActivity.update({ where: { id }, data: { removed: true } });
  return res.status(200).json({ success: true, result: null, message: 'Activity deleted.' });
};
