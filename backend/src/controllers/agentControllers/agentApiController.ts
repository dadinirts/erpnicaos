import Joi from 'joi';
import type { Request, Response } from 'express';
import { prisma } from '@/config/prisma';
import type { AgentRequest } from '@/middlewares/agentAuth';
import {
  AGENT_SCOPES,
  ENTITY_SCOPE_MAP,
  normalizeIp,
  recordAgentAuditLog,
  signAgentToken,
  verifySecret,
} from '@/services/agentSecurityService';

const appControllers = require('@/controllers/appControllers');
const settingController = require('@/controllers/coreControllers/settingController');
const stockService = require('@/services/stockService');

function resolveController(entity: string) {
  const key = String(entity || '').toLowerCase();
  const meta = ENTITY_SCOPE_MAP[key];
  if (!meta) return null;
  const controller = meta.isCore ? settingController : appControllers[meta.controllerKey];
  if (!controller) return null;
  return { meta, controller };
}

const getIp = (req: Request) =>
  normalizeIp(
    (req.headers['x-forwarded-for'] as string | undefined) || req.ip || req.socket?.remoteAddress
  );

const tokenSchema = Joi.object({
  clientId: Joi.string().trim().min(5).max(80).required(),
  clientSecret: Joi.string().trim().min(10).max(200).required(),
});

export const issueAgentToken = async (req: Request, res: Response) => {
  const startedAt = Date.now();
  const ip = getIp(req);
  const { error, value } = tokenSchema.validate(req.body || {});
  if (error) {
    return res.status(400).json({
      success: false,
      result: null,
      message: error.details[0]?.message || 'Invalid credentials payload.',
    });
  }

  const agent = await prisma.agentCredential.findUnique({
    where: { clientId: value.clientId },
  });

  if (!agent) {
    void recordAgentAuditLog({
      clientId: value.clientId,
      method: req.method,
      path: req.originalUrl,
      statusCode: 401,
      success: false,
      ip,
      durationMs: Date.now() - startedAt,
      errorMessage: 'Unknown clientId',
    });
    return res.status(401).json({
      success: false,
      result: null,
      message: 'Invalid agent credentials.',
    });
  }

  const secretOk = await verifySecret(value.clientSecret, agent.secretHash);
  if (!secretOk) {
    void recordAgentAuditLog({
      agentId: agent.id,
      agentName: agent.name,
      clientId: agent.clientId,
      method: req.method,
      path: req.originalUrl,
      statusCode: 401,
      success: false,
      ip,
      durationMs: Date.now() - startedAt,
      errorMessage: 'Invalid clientSecret',
    });
    return res.status(401).json({
      success: false,
      result: null,
      message: 'Invalid agent credentials.',
    });
  }

  if (!agent.enabled || agent.revokedAt) {
    void recordAgentAuditLog({
      agentId: agent.id,
      agentName: agent.name,
      clientId: agent.clientId,
      method: req.method,
      path: req.originalUrl,
      statusCode: 403,
      success: false,
      ip,
      durationMs: Date.now() - startedAt,
      errorMessage: 'Agent credential disabled or revoked',
    });
    return res.status(403).json({
      success: false,
      result: null,
      message: 'Agent credential is disabled or revoked.',
    });
  }

  if (agent.expiresAt && agent.expiresAt.getTime() <= Date.now()) {
    return res.status(403).json({
      success: false,
      result: null,
      message: 'Agent credential has expired.',
    });
  }

  if (agent.allowedIps && agent.allowedIps.length > 0 && !agent.allowedIps.includes(ip)) {
    void recordAgentAuditLog({
      agentId: agent.id,
      agentName: agent.name,
      clientId: agent.clientId,
      method: req.method,
      path: req.originalUrl,
      statusCode: 403,
      success: false,
      ip,
      durationMs: Date.now() - startedAt,
      errorMessage: `IP ${ip} not in allowlist`,
    });
    return res.status(403).json({
      success: false,
      result: null,
      message: 'Request IP is not authorized for this agent.',
    });
  }

  const { accessToken, expiresIn } = signAgentToken(agent);

  void prisma.agentCredential
    .update({
      where: { id: agent.id },
      data: { lastUsedAt: new Date(), lastUsedIp: ip || null },
    })
    .catch(() => {});

  void recordAgentAuditLog({
    agentId: agent.id,
    agentName: agent.name,
    clientId: agent.clientId,
    method: req.method,
    path: req.originalUrl,
    scopeUsed: 'auth:token',
    statusCode: 200,
    success: true,
    ip,
    durationMs: Date.now() - startedAt,
  });

  return res.status(200).json({
    success: true,
    result: {
      accessToken,
      tokenType: 'Bearer',
      expiresIn,
      scopes: agent.scopes,
      agent: {
        id: agent.id,
        name: agent.name,
        clientId: agent.clientId,
      },
    },
    message: 'Agent JWT issued successfully.',
  });
};

export const getAgentMe = async (req: AgentRequest, res: Response) => {
  return res.status(200).json({
    success: true,
    result: {
      id: req.agent?.id,
      name: req.agent?.name,
      clientId: req.agent?.clientId,
      scopes: req.agent?.scopes,
      rateLimitPerMinute: req.agent?.rateLimitPerMinute,
      allowedIps: req.agent?.allowedIps,
      expiresAt: req.agent?.expiresAt,
    },
  });
};

export const getCapabilities = async (req: AgentRequest, res: Response) => {
  const scopes = new Set(req.agent?.scopes || []);
  const entities = Object.values(ENTITY_SCOPE_MAP).map((m) => ({
    entity: m.entity,
    label: m.label,
    canRead: scopes.has('read:all'),
    canWrite: scopes.has(m.writeScope),
    canDelete: scopes.has('admin:delete'),
    requiredWriteScope: m.writeScope,
  }));

  return res.status(200).json({
    success: true,
    result: {
      apiVersion: 'v1',
      basePath: '/api/agent/v1',
      auth: {
        tokenEndpoint: 'POST /api/agent/v1/auth/token',
        tokenType: 'Bearer JWT (15 min TTL)',
      },
      guardrails: {
        idempotencyHeader: 'Idempotency-Key',
        dryRunSupport: 'Pass ?dryRun=true or {"dryRun": true} on POST/PATCH/DELETE',
        deleteConfirmationHeader: 'X-Confirm-Action: true (required for DELETE)',
        forbiddenEntities: ['admin', 'adminpassword', 'agentcredential', 'agentauditlog'],
      },
      availableScopes: AGENT_SCOPES.map((s) => ({
        ...s,
        granted: scopes.has(s.key),
      })),
      entities,
      actions: [
        { method: 'GET', path: '/api/agent/v1/summary', scope: 'read:all' },
        { method: 'POST', path: '/api/agent/v1/actions/adjust-stock', scope: 'write:catalog' },
        { method: 'POST', path: '/api/agent/v1/actions/convert-quote/:id', scope: 'write:sales' },
        { method: 'PATCH', path: '/api/agent/v1/settings/brand', scope: 'write:settings' },
      ],
    },
  });
};

export const getAgentSummary = async (_req: AgentRequest, res: Response) => {
  const [clients, leads, products, invoices, quotes, salesOrders, lowStockProducts] =
    await Promise.all([
      prisma.client.count({ where: { removed: false } }),
      prisma.lead.count({ where: { removed: false } }),
      prisma.product.count({ where: { removed: false } }),
      prisma.invoice.aggregate({
        where: { removed: false },
        _count: { id: true },
        _sum: { total: true, credit: true },
      }),
      prisma.quote.count({ where: { removed: false } }),
      prisma.salesOrder.count({ where: { removed: false } }),
      prisma.product.findMany({
        where: { removed: false, trackStock: true },
        select: { id: true, name: true, sku: true, stockQuantity: true, reservedQuantity: true, minStock: true },
        take: 100,
      }),
    ]);

  const lowStock = lowStockProducts.filter(
    (p) => p.stockQuantity - p.reservedQuantity <= (p.minStock || 0)
  );

  return res.status(200).json({
    success: true,
    result: {
      counts: {
        clients,
        leads,
        products,
        invoices: invoices._count.id,
        quotes,
        salesOrders,
      },
      finance: {
        totalInvoiced: invoices._sum.total || 0,
        totalCollected: invoices._sum.credit || 0,
        totalOutstanding: Math.max(0, (invoices._sum.total || 0) - (invoices._sum.credit || 0)),
      },
      lowStockAlerts: lowStock.slice(0, 15).map((p) => ({
        id: p.id,
        name: p.name,
        sku: p.sku,
        availableQuantity: p.stockQuantity - p.reservedQuantity,
        minStock: p.minStock,
      })),
    },
  });
};

export const listEntityRecords = async (req: AgentRequest, res: Response) => {
  const resolved = resolveController(String(req.params.entity));
  if (!resolved) {
    return res.status(404).json({ success: false, result: null, message: 'Entity not allowed or not found.' });
  }
  if (req.agentAuditMeta) req.agentAuditMeta.entity = resolved.meta.entity;

  // Hide private settings from agent listing
  if (resolved.meta.entity === 'setting') {
    const rows = await prisma.setting.findMany({
      where: { removed: false, isPrivate: false },
      orderBy: { settingKey: 'asc' },
    });
    return res.status(200).json({ success: true, result: rows });
  }

  if (req.query?.q && typeof resolved.controller.search === 'function') {
    return resolved.controller.search(req, res);
  }
  if (req.query?.filter && req.query?.equal && typeof resolved.controller.filter === 'function') {
    return resolved.controller.filter(req, res);
  }
  return resolved.controller.list(req, res);
};

export const readEntityRecord = async (req: AgentRequest, res: Response) => {
  const resolved = resolveController(String(req.params.entity));
  if (!resolved) {
    return res.status(404).json({ success: false, result: null, message: 'Entity not allowed or not found.' });
  }
  if (req.agentAuditMeta) {
    req.agentAuditMeta.entity = resolved.meta.entity;
    req.agentAuditMeta.entityId = String(req.params.id);
  }

  if (resolved.meta.entity === 'setting') {
    const row = await prisma.setting.findFirst({
      where: {
        removed: false,
        OR: [{ id: String(req.params.id) }, { settingKey: String(req.params.id).toLowerCase() }],
      },
    });
    if (!row || row.isPrivate) {
      return res.status(404).json({ success: false, result: null, message: 'Setting not found.' });
    }
    return res.status(200).json({ success: true, result: row });
  }

  return resolved.controller.read(req, res);
};

export const createEntityRecord = async (req: AgentRequest, res: Response) => {
  const resolved = resolveController(String(req.params.entity));
  if (!resolved) {
    return res.status(404).json({ success: false, result: null, message: 'Entity not allowed or not found.' });
  }
  if (req.agentAuditMeta) {
    req.agentAuditMeta.entity = resolved.meta.entity;
    req.agentAuditMeta.scopeUsed = resolved.meta.writeScope;
  }

  if (!req.agent?.scopes.includes(resolved.meta.writeScope)) {
    return res.status(403).json({
      success: false,
      result: null,
      message: `Forbidden: agent lacks required scope '${resolved.meta.writeScope}'.`,
    });
  }

  if (resolved.meta.entity === 'setting' && req.body?.isPrivate === true) {
    return res.status(403).json({
      success: false,
      result: null,
      message: 'Forbidden: agents cannot create private settings.',
    });
  }

  if (req.agentAuditMeta?.dryRun) {
    return res.status(200).json({
      success: true,
      dryRun: true,
      result: {
        wouldCreate: resolved.meta.entity,
        payloadKeys: Object.keys(req.body || {}).filter((k) => k !== 'dryRun'),
      },
      message: 'Dry-run validated. No database changes were made.',
    });
  }

  // Strip dryRun flag before delegating
  if (req.body && typeof req.body === 'object' && 'dryRun' in req.body) {
    delete req.body.dryRun;
  }

  return resolved.controller.create(req, res);
};

export const updateEntityRecord = async (req: AgentRequest, res: Response) => {
  const resolved = resolveController(String(req.params.entity));
  if (!resolved) {
    return res.status(404).json({ success: false, result: null, message: 'Entity not allowed or not found.' });
  }
  if (req.agentAuditMeta) {
    req.agentAuditMeta.entity = resolved.meta.entity;
    req.agentAuditMeta.entityId = String(req.params.id);
    req.agentAuditMeta.scopeUsed = resolved.meta.writeScope;
  }

  if (!req.agent?.scopes.includes(resolved.meta.writeScope)) {
    return res.status(403).json({
      success: false,
      result: null,
      message: `Forbidden: agent lacks required scope '${resolved.meta.writeScope}'.`,
    });
  }

  if (resolved.meta.entity === 'setting') {
    const existing = await prisma.setting.findFirst({
      where: {
        removed: false,
        OR: [{ id: String(req.params.id) }, { settingKey: String(req.params.id).toLowerCase() }],
      },
    });
    if (!existing) {
      return res.status(404).json({ success: false, result: null, message: 'Setting not found.' });
    }
    if (existing.isPrivate) {
      return res.status(403).json({
        success: false,
        result: null,
        message: 'Forbidden: agents cannot modify private settings.',
      });
    }
    if (req.agentAuditMeta?.dryRun) {
      return res.status(200).json({
        success: true,
        dryRun: true,
        result: { wouldUpdateSetting: existing.settingKey, newValue: req.body?.settingValue },
        message: 'Dry-run validated. No database changes were made.',
      });
    }
    const updated = await prisma.setting.update({
      where: { id: existing.id },
      data: { settingValue: req.body?.settingValue as any },
    });
    return res.status(200).json({ success: true, result: updated, message: 'Setting updated.' });
  }

  if (req.agentAuditMeta?.dryRun) {
    return res.status(200).json({
      success: true,
      dryRun: true,
      result: {
        wouldUpdate: resolved.meta.entity,
        id: String(req.params.id),
        payloadKeys: Object.keys(req.body || {}).filter((k) => k !== 'dryRun'),
      },
      message: 'Dry-run validated. No database changes were made.',
    });
  }

  if (req.body && typeof req.body === 'object' && 'dryRun' in req.body) {
    delete req.body.dryRun;
  }

  return resolved.controller.update(req, res);
};

export const deleteEntityRecord = async (req: AgentRequest, res: Response) => {
  const resolved = resolveController(String(req.params.entity));
  if (!resolved || resolved.meta.entity === 'setting') {
    return res.status(404).json({ success: false, result: null, message: 'Entity cannot be deleted by agent.' });
  }
  if (req.agentAuditMeta) {
    req.agentAuditMeta.entity = resolved.meta.entity;
    req.agentAuditMeta.entityId = String(req.params.id);
    req.agentAuditMeta.scopeUsed = 'admin:delete';
  }

  if (!req.agent?.scopes.includes('admin:delete')) {
    return res.status(403).json({
      success: false,
      result: null,
      message: "Forbidden: agent lacks required scope 'admin:delete'.",
    });
  }

  if (req.agentAuditMeta?.dryRun) {
    return res.status(200).json({
      success: true,
      dryRun: true,
      result: { wouldDelete: resolved.meta.entity, id: String(req.params.id) },
      message: 'Dry-run validated. No database changes were made.',
    });
  }

  const confirmed = String(req.headers['x-confirm-action'] || '').toLowerCase() === 'true';
  if (!confirmed) {
    return res.status(400).json({
      success: false,
      result: null,
      message: 'Missing required safety header: X-Confirm-Action: true.',
    });
  }

  return resolved.controller.delete(req, res);
};

const adjustStockSchema = Joi.object({
  productId: Joi.string().trim().required(),
  type: Joi.string().valid('in', 'out', 'adjustment').required(),
  quantity: Joi.number().positive().required(),
  notes: Joi.string().max(400).allow(''),
  reference: Joi.string().max(120).allow(''),
  dryRun: Joi.boolean().optional(),
});

export const adjustStockAction = async (req: AgentRequest, res: Response) => {
  const { error, value } = adjustStockSchema.validate(req.body || {});
  if (error) {
    return res.status(400).json({
      success: false,
      result: null,
      message: error.details[0]?.message,
    });
  }
  if (req.agentAuditMeta) {
    req.agentAuditMeta.entity = 'product';
    req.agentAuditMeta.entityId = value.productId;
  }

  if (req.agentAuditMeta?.dryRun) {
    return res.status(200).json({
      success: true,
      dryRun: true,
      result: value,
      message: 'Dry-run validated. Stock was not modified.',
    });
  }

  const result = await stockService.adjustStock({
    productId: value.productId,
    type: value.type,
    quantity: value.quantity,
    notes: value.notes || `Adjusted by AI agent: ${req.agent?.name}`,
    reference: value.reference || `agent:${req.agent?.clientId}`,
    referenceModel: 'AgentCredential',
    createdBy: req.admin?.id,
  });

  return res.status(200).json({
    success: true,
    result,
    message: 'Stock adjusted successfully.',
  });
};

export const convertQuoteAction = async (req: AgentRequest, res: Response) => {
  if (req.agentAuditMeta) {
    req.agentAuditMeta.entity = 'quote';
    req.agentAuditMeta.entityId = String(req.params.id);
  }
  if (req.agentAuditMeta?.dryRun) {
    return res.status(200).json({
      success: true,
      dryRun: true,
      result: { wouldConvertQuoteId: String(req.params.id) },
      message: 'Dry-run validated. Quote was not converted.',
    });
  }
  return appControllers.quoteController.convert(req, res);
};

const brandUpdateSchema = Joi.object({
  company_name: Joi.string().trim().min(1).max(120),
  company_tagline: Joi.string().trim().max(180).allow(''),
  company_primary_color: Joi.string().pattern(/^#[0-9a-fA-F]{6}$/),
  company_email: Joi.string().email({ tlds: { allow: false } }).allow(''),
  company_phone: Joi.string().max(60).allow(''),
  company_website: Joi.string().max(180).allow(''),
  dryRun: Joi.boolean().optional(),
});

export const updateBrandSettingsAction = async (req: AgentRequest, res: Response) => {
  const { error, value } = brandUpdateSchema.validate(req.body || {});
  if (error) {
    return res.status(400).json({
      success: false,
      result: null,
      message: error.details[0]?.message,
    });
  }
  const { dryRun: _d, ...fields } = value;
  const entries = Object.entries(fields);
  if (entries.length === 0) {
    return res.status(400).json({
      success: false,
      result: null,
      message: 'Provide at least one brand field to update.',
    });
  }

  if (req.agentAuditMeta) {
    req.agentAuditMeta.entity = 'setting';
    req.agentAuditMeta.entityId = 'brand';
  }

  if (req.agentAuditMeta?.dryRun) {
    return res.status(200).json({
      success: true,
      dryRun: true,
      result: { wouldUpdate: fields },
      message: 'Dry-run validated. Brand settings were not modified.',
    });
  }

  await prisma.$transaction(async (tx) => {
    for (const [key, val] of entries) {
      await tx.setting.upsert({
        where: { settingKey: key },
        update: { settingValue: val as any },
        create: {
          settingCategory: 'company_settings',
          settingKey: key,
          settingValue: val as any,
          valueType: 'string',
        },
      });
    }
  });

  return res.status(200).json({
    success: true,
    result: fields,
    message: 'Brand settings updated successfully.',
  });
};
