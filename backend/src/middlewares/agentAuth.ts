import type { Request, Response, NextFunction } from 'express';
import { prisma } from '@/config/prisma';
import { withMongoCompat } from '@/utils/serialize';
import {
  checkAgentRateLimit,
  normalizeIp,
  recordAgentAuditLog,
  verifyAgentToken,
} from '@/services/agentSecurityService';

export interface AgentContext {
  id: string;
  name: string;
  clientId: string;
  scopes: string[];
  rateLimitPerMinute: number;
  allowedIps: string[];
  tokenVersion: number;
  expiresAt: Date | null;
}

export interface AgentRequest extends Request {
  agent?: AgentContext;
  agentAuditMeta?: {
    scopeUsed?: string;
    entity?: string;
    entityId?: string;
    dryRun?: boolean;
    errorMessage?: string;
  };
  admin?: any;
}

const isDryRunRequest = (req: Request): boolean => {
  const q = String(req.query?.dryRun ?? '').toLowerCase();
  return q === 'true' || q === '1' || req.body?.dryRun === true;
};

export const authenticateAgent = async (
  req: AgentRequest,
  res: Response,
  next: NextFunction
) => {
  const startedAt = Date.now();
  const ip = normalizeIp(
    (req.headers['x-forwarded-for'] as string | undefined) || req.ip || req.socket?.remoteAddress
  );
  req.agentAuditMeta = { dryRun: isDryRunRequest(req) };

  const authHeader = req.headers['authorization'];
  const token = authHeader?.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';

  if (!token) {
    void recordAgentAuditLog({
      method: req.method,
      path: req.originalUrl,
      statusCode: 401,
      success: false,
      ip,
      durationMs: Date.now() - startedAt,
      errorMessage: 'Missing Bearer token',
    });
    return res.status(401).json({
      success: false,
      result: null,
      message: 'Missing Authorization Bearer token.',
    });
  }

  let payload;
  try {
    payload = verifyAgentToken(token);
  } catch {
    void recordAgentAuditLog({
      method: req.method,
      path: req.originalUrl,
      statusCode: 401,
      success: false,
      ip,
      durationMs: Date.now() - startedAt,
      errorMessage: 'Invalid or expired agent JWT',
    });
    return res.status(401).json({
      success: false,
      result: null,
      message: 'Invalid or expired agent token.',
      jwtExpired: true,
    });
  }

  try {
    const agent = await prisma.agentCredential.findUnique({
      where: { id: payload.agentId },
      include: { createdBy: true },
    });

    if (!agent || !agent.enabled || agent.revokedAt) {
      void recordAgentAuditLog({
        agentId: agent?.id ?? null,
        agentName: agent?.name ?? null,
        clientId: payload.clientId,
        method: req.method,
        path: req.originalUrl,
        statusCode: 401,
        success: false,
        ip,
        durationMs: Date.now() - startedAt,
        errorMessage: 'Agent credential disabled or revoked (kill switch)',
      });
      return res.status(401).json({
        success: false,
        result: null,
        message: 'Agent credential is disabled or revoked.',
      });
    }

    if (agent.expiresAt && agent.expiresAt.getTime() <= Date.now()) {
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
        errorMessage: 'Agent credential expired',
      });
      return res.status(401).json({
        success: false,
        result: null,
        message: 'Agent credential has expired.',
      });
    }

    if (agent.tokenVersion !== payload.tokenVersion) {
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
        errorMessage: 'Agent token invalidated by secret rotation or revocation',
      });
      return res.status(401).json({
        success: false,
        result: null,
        message: 'Token has been invalidated. Request a new token.',
        jwtExpired: true,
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

    const rate = checkAgentRateLimit(agent.id, agent.rateLimitPerMinute);
    res.setHeader('X-RateLimit-Limit', String(agent.rateLimitPerMinute));
    res.setHeader('X-RateLimit-Remaining', String(rate.remaining));
    if (!rate.allowed) {
      res.setHeader('Retry-After', String(rate.retryAfterSec));
      void recordAgentAuditLog({
        agentId: agent.id,
        agentName: agent.name,
        clientId: agent.clientId,
        method: req.method,
        path: req.originalUrl,
        statusCode: 429,
        success: false,
        ip,
        durationMs: Date.now() - startedAt,
        errorMessage: 'Rate limit exceeded',
      });
      return res.status(429).json({
        success: false,
        result: null,
        message: `Rate limit exceeded. Retry in ${rate.retryAfterSec}s.`,
      });
    }

    req.agent = {
      id: agent.id,
      name: agent.name,
      clientId: agent.clientId,
      scopes: agent.scopes,
      rateLimitPerMinute: agent.rateLimitPerMinute,
      allowedIps: agent.allowedIps,
      tokenVersion: agent.tokenVersion,
      expiresAt: agent.expiresAt,
    };
    req.admin = withMongoCompat(agent.createdBy);

    // Update lastUsedAt asynchronously (non-blocking)
    void prisma.agentCredential
      .update({
        where: { id: agent.id },
        data: { lastUsedAt: new Date(), lastUsedIp: ip || null },
      })
      .catch(() => {});

    res.on('finish', () => {
      const meta = req.agentAuditMeta || {};
      void recordAgentAuditLog({
        agentId: agent.id,
        agentName: agent.name,
        clientId: agent.clientId,
        method: req.method,
        path: req.originalUrl,
        scopeUsed: meta.scopeUsed ?? null,
        entity: meta.entity ?? (typeof req.params?.entity === 'string' ? req.params.entity : null),
        entityId: meta.entityId ?? (typeof req.params?.id === 'string' ? req.params.id : null),
        statusCode: res.statusCode,
        success: res.statusCode >= 200 && res.statusCode < 400,
        dryRun: Boolean(meta.dryRun),
        ip,
        durationMs: Date.now() - startedAt,
        requestSummary: req.method === 'GET' ? req.query : req.body,
        errorMessage:
          meta.errorMessage || (res.statusCode >= 400 ? `HTTP ${res.statusCode}` : null),
      });
    });

    next();
  } catch (err) {
    return res.status(503).json({
      success: false,
      result: null,
      message: (err as Error)?.message || 'Agent authentication error',
    });
  }
};

export const requireAgentScope = (scope: string) => {
  return (req: AgentRequest, res: Response, next: NextFunction) => {
    if (!req.agent) {
      return res.status(401).json({ success: false, result: null, message: 'Unauthorized agent.' });
    }
    if (req.agentAuditMeta) req.agentAuditMeta.scopeUsed = scope;
    if (!req.agent.scopes.includes(scope)) {
      if (req.agentAuditMeta) {
        req.agentAuditMeta.errorMessage = `Missing scope: ${scope}`;
      }
      return res.status(403).json({
        success: false,
        result: null,
        message: `Forbidden: agent lacks required scope '${scope}'.`,
      });
    }
    next();
  };
};

export const handleAgentIdempotency = async (
  req: AgentRequest,
  res: Response,
  next: NextFunction
) => {
  if (!['POST', 'PATCH'].includes(req.method) || !req.agent || req.agentAuditMeta?.dryRun) {
    return next();
  }

  const keyHeader = req.headers['idempotency-key'];
  const key = typeof keyHeader === 'string' ? keyHeader.trim() : '';
  if (!key) return next();

  if (key.length > 128) {
    return res.status(400).json({
      success: false,
      result: null,
      message: 'Idempotency-Key must be 128 characters or fewer.',
    });
  }

  try {
    const existing = await prisma.agentIdempotency.findUnique({
      where: { agentId_key: { agentId: req.agent.id, key } },
    });
    if (existing && existing.expiresAt.getTime() > Date.now()) {
      res.setHeader('X-Idempotent-Replay', 'true');
      return res.status(existing.statusCode).json(existing.responseBody);
    }

    const originalJson = res.json.bind(res);
    const agentId = req.agent.id;
    res.json = ((body: unknown) => {
      if (res.statusCode < 500) {
        const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
        void prisma.agentIdempotency
          .upsert({
            where: { agentId_key: { agentId, key } },
            update: {
              method: req.method,
              path: req.originalUrl,
              statusCode: res.statusCode,
              responseBody: body as any,
              expiresAt,
            },
            create: {
              agentId,
              key,
              method: req.method,
              path: req.originalUrl,
              statusCode: res.statusCode,
              responseBody: body as any,
              expiresAt,
            },
          })
          .catch(() => {});
      }
      return originalJson(body);
    }) as Response['json'];

    next();
  } catch {
    next();
  }
};
