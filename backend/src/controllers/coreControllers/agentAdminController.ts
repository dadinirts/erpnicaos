import Joi from 'joi';
import type { Request, Response } from 'express';
import type { AuthenticatedRequest } from '@/types/common';
import { prisma } from '@/config/prisma';
import {
  AGENT_SCOPES,
  DEFAULT_AGENT_SCOPES,
  VALID_SCOPE_KEYS,
  generateClientId,
  generateClientSecret,
  getSecretPrefix,
  hashSecret,
} from '@/services/agentSecurityService';

function requireOwner(req: Request, res: Response): string | null {
  const admin = (req as AuthenticatedRequest).admin as { id?: string; _id?: string; role?: string } | undefined;
  const adminId = admin?.id || admin?._id;
  if (!adminId) {
    res.status(401).json({ success: false, result: null, message: 'Unauthorized.' });
    return null;
  }
  if (admin?.role && admin.role !== 'owner' && admin.role !== 'admin') {
    res.status(403).json({ success: false, result: null, message: 'Owner role required.' });
    return null;
  }
  return adminId;
}

const createSchema = Joi.object({
  name: Joi.string().trim().min(2).max(100).required(),
  description: Joi.string().trim().max(300).allow('', null),
  scopes: Joi.array().items(Joi.string()).min(1),
  allowedIps: Joi.array().items(Joi.string().trim().max(64)),
  rateLimitPerMinute: Joi.number().integer().min(1).max(600),
  expiresAt: Joi.date().iso().allow(null),
});

const updateSchema = Joi.object({
  name: Joi.string().trim().min(2).max(100),
  description: Joi.string().trim().max(300).allow('', null),
  scopes: Joi.array().items(Joi.string()).min(1),
  allowedIps: Joi.array().items(Joi.string().trim().max(64)),
  rateLimitPerMinute: Joi.number().integer().min(1).max(600),
  enabled: Joi.boolean(),
  expiresAt: Joi.date().iso().allow(null),
});

const sanitizeScopes = (raw?: string[]): string[] => {
  if (!Array.isArray(raw) || raw.length === 0) return [...DEFAULT_AGENT_SCOPES];
  return Array.from(new Set(raw.filter((s) => VALID_SCOPE_KEYS.has(s))));
};

const publicAgentSelect = {
  id: true,
  name: true,
  description: true,
  clientId: true,
  secretPrefix: true,
  scopes: true,
  enabled: true,
  revokedAt: true,
  expiresAt: true,
  tokenVersion: true,
  allowedIps: true,
  rateLimitPerMinute: true,
  lastUsedAt: true,
  lastUsedIp: true,
  created: true,
  updated: true,
  _count: { select: { auditLogs: true } },
};

export const listScopeCatalog = async (req: Request, res: Response) => {
  if (!requireOwner(req, res)) return;
  return res.status(200).json({
    success: true,
    result: AGENT_SCOPES,
  });
};

export const listAgents = async (req: Request, res: Response) => {
  if (!requireOwner(req, res)) return;
  const rows = await prisma.agentCredential.findMany({
    select: publicAgentSelect,
    orderBy: { created: 'desc' },
  });
  return res.status(200).json({
    success: true,
    result: rows,
  });
};

export const createAgent = async (req: Request, res: Response) => {
  const adminId = requireOwner(req, res);
  if (!adminId) return;

  const { error, value } = createSchema.validate(req.body || {});
  if (error) {
    return res.status(400).json({
      success: false,
      result: null,
      message: error.details[0]?.message || 'Invalid agent payload.',
    });
  }

  const scopes = sanitizeScopes(value.scopes);
  if (scopes.length === 0) {
    return res.status(400).json({
      success: false,
      result: null,
      message: 'At least one valid scope is required.',
    });
  }

  const clientId = generateClientId();
  const clientSecret = generateClientSecret();
  const secretHash = await hashSecret(clientSecret);
  const secretPrefix = getSecretPrefix(clientSecret);

  const created = await prisma.agentCredential.create({
    data: {
      name: value.name,
      description: value.description || null,
      clientId,
      secretHash,
      secretPrefix,
      scopes,
      allowedIps: (value.allowedIps || []).filter(Boolean),
      rateLimitPerMinute: value.rateLimitPerMinute ?? 60,
      expiresAt: value.expiresAt ? new Date(value.expiresAt) : null,
      createdById: adminId,
    },
    select: publicAgentSelect,
  });

  return res.status(201).json({
    success: true,
    result: {
      agent: created,
      clientId,
      clientSecret,
    },
    message: 'Agent created. Copy the clientSecret now; it will not be shown again.',
  });
};

export const updateAgent = async (req: Request, res: Response) => {
  if (!requireOwner(req, res)) return;
  const id = String(req.params.id);

  const { error, value } = updateSchema.validate(req.body || {});
  if (error) {
    return res.status(400).json({
      success: false,
      result: null,
      message: error.details[0]?.message,
    });
  }

  const existing = await prisma.agentCredential.findUnique({ where: { id } });
  if (!existing) {
    return res.status(404).json({ success: false, result: null, message: 'Agent not found.' });
  }
  if (existing.revokedAt) {
    return res.status(400).json({
      success: false,
      result: null,
      message: 'Cannot modify a revoked agent credential.',
    });
  }

  const data: Record<string, unknown> = {};
  if (value.name !== undefined) data.name = value.name;
  if (value.description !== undefined) data.description = value.description || null;
  if (value.allowedIps !== undefined) data.allowedIps = value.allowedIps.filter(Boolean);
  if (value.rateLimitPerMinute !== undefined) data.rateLimitPerMinute = value.rateLimitPerMinute;
  if (value.enabled !== undefined) data.enabled = value.enabled;
  if (value.expiresAt !== undefined) data.expiresAt = value.expiresAt ? new Date(value.expiresAt) : null;
  if (value.scopes !== undefined) {
    const scopes = sanitizeScopes(value.scopes);
    if (scopes.length === 0) {
      return res.status(400).json({ success: false, result: null, message: 'At least one valid scope is required.' });
    }
    data.scopes = scopes;
    data.tokenVersion = { increment: 1 };
  }

  const updated = await prisma.agentCredential.update({
    where: { id },
    data: data as any,
    select: publicAgentSelect,
  });

  return res.status(200).json({
    success: true,
    result: updated,
    message: 'Agent updated successfully.',
  });
};

export const rotateAgentSecret = async (req: Request, res: Response) => {
  if (!requireOwner(req, res)) return;
  const id = String(req.params.id);

  const existing = await prisma.agentCredential.findUnique({ where: { id } });
  if (!existing) {
    return res.status(404).json({ success: false, result: null, message: 'Agent not found.' });
  }
  if (existing.revokedAt) {
    return res.status(400).json({
      success: false,
      result: null,
      message: 'Cannot rotate secret for a revoked agent.',
    });
  }

  const clientSecret = generateClientSecret();
  const secretHash = await hashSecret(clientSecret);
  const secretPrefix = getSecretPrefix(clientSecret);

  const updated = await prisma.agentCredential.update({
    where: { id },
    data: {
      secretHash,
      secretPrefix,
      tokenVersion: { increment: 1 },
    },
    select: publicAgentSelect,
  });

  return res.status(200).json({
    success: true,
    result: {
      agent: updated,
      clientId: updated.clientId,
      clientSecret,
    },
    message: 'Secret rotated and previous tokens invalidated. Copy the new secret now.',
  });
};

export const revokeAgent = async (req: Request, res: Response) => {
  if (!requireOwner(req, res)) return;
  const id = String(req.params.id);

  const existing = await prisma.agentCredential.findUnique({ where: { id } });
  if (!existing) {
    return res.status(404).json({ success: false, result: null, message: 'Agent not found.' });
  }

  const updated = await prisma.agentCredential.update({
    where: { id },
    data: {
      enabled: false,
      revokedAt: new Date(),
      tokenVersion: { increment: 1 },
    },
    select: publicAgentSelect,
  });

  return res.status(200).json({
    success: true,
    result: updated,
    message: 'Agent credential revoked permanently.',
  });
};

export const listAgentAuditLogs = async (req: Request, res: Response) => {
  if (!requireOwner(req, res)) return;

  const limit = Math.min(200, Math.max(1, Number(req.query?.limit) || 50));
  const where: Record<string, unknown> = {};
  if (req.query?.agentId) where.agentId = String(req.query.agentId);
  if (req.query?.entity) where.entity = String(req.query.entity);
  if (req.query?.success === 'true') where.success = true;
  if (req.query?.success === 'false') where.success = false;

  const rows = await prisma.agentAuditLog.findMany({
    where,
    orderBy: { created: 'desc' },
    take: limit,
  });

  return res.status(200).json({
    success: true,
    result: rows,
  });
};
