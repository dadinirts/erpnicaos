import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { prisma } from '@/config/prisma';

export const AGENT_TOKEN_TTL_SECONDS = 900; // 15 minutes
export const AGENT_JWT_ISSUER = 'cacao-erp';
export const AGENT_JWT_AUDIENCE = 'agent-api';

export interface AgentScopeDef {
  key: string;
  label: string;
  description: string;
  dangerous?: boolean;
}

export const AGENT_SCOPES: AgentScopeDef[] = [
  {
    key: 'read:all',
    label: 'Lectura general',
    description: 'Consultar resumen, clientes, leads, productos, inventario, cotizaciones, órdenes, facturas, pagos y configuración pública.',
  },
  {
    key: 'write:crm',
    label: 'CRM (Clientes y Leads)',
    description: 'Crear y actualizar clientes y prospectos.',
  },
  {
    key: 'write:catalog',
    label: 'Catálogo e Inventario',
    description: 'Crear y actualizar productos, categorías y ajustar existencias de inventario.',
  },
  {
    key: 'write:sales',
    label: 'Ventas y Cotizaciones',
    description: 'Crear y actualizar cotizaciones, órdenes de venta y convertir cotizaciones a factura.',
  },
  {
    key: 'write:finance',
    label: 'Finanzas y Facturación',
    description: 'Crear y actualizar facturas, pagos, impuestos y métodos de pago.',
  },
  {
    key: 'write:settings',
    label: 'Configuración y Marca',
    description: 'Actualizar identidad de marca y parámetros no sensibles del sistema.',
  },
  {
    key: 'admin:delete',
    label: 'Eliminación lógica (Soft-Delete)',
    description: 'Permite eliminar (soft-delete) registros exigiendo además la cabecera X-Confirm-Action: true.',
    dangerous: true,
  },
];

export const VALID_SCOPE_KEYS = new Set(AGENT_SCOPES.map((s) => s.key));

export const DEFAULT_AGENT_SCOPES = [
  'read:all',
  'write:crm',
  'write:catalog',
  'write:sales',
  'write:finance',
  'write:settings',
];

export interface EntityMeta {
  entity: string;
  writeScope: string;
  controllerKey: string;
  isCore?: boolean;
  label: string;
}

export const ENTITY_SCOPE_MAP: Record<string, EntityMeta> = {
  client: { entity: 'client', writeScope: 'write:crm', controllerKey: 'clientController', label: 'Clientes' },
  lead: { entity: 'lead', writeScope: 'write:crm', controllerKey: 'leadController', label: 'Leads' },
  product: { entity: 'product', writeScope: 'write:catalog', controllerKey: 'productController', label: 'Productos' },
  productcategory: { entity: 'productcategory', writeScope: 'write:catalog', controllerKey: 'productCategoryController', label: 'Categorías' },
  inventorystock: { entity: 'inventorystock', writeScope: 'write:catalog', controllerKey: 'inventoryStockController', label: 'Movimientos de Inventario' },
  quote: { entity: 'quote', writeScope: 'write:sales', controllerKey: 'quoteController', label: 'Cotizaciones' },
  salesorder: { entity: 'salesorder', writeScope: 'write:sales', controllerKey: 'salesOrderController', label: 'Órdenes de Venta' },
  invoice: { entity: 'invoice', writeScope: 'write:finance', controllerKey: 'invoiceController', label: 'Facturas' },
  payment: { entity: 'payment', writeScope: 'write:finance', controllerKey: 'paymentController', label: 'Pagos' },
  taxes: { entity: 'taxes', writeScope: 'write:finance', controllerKey: 'taxesController', label: 'Impuestos' },
  paymentmode: { entity: 'paymentmode', writeScope: 'write:finance', controllerKey: 'paymentModeController', label: 'Modos de Pago' },
  setting: { entity: 'setting', writeScope: 'write:settings', controllerKey: 'settingController', isCore: true, label: 'Configuración' },
};

const SENSITIVE_KEY_RE = /(secret|password|token|authorization|apikey|api_key|cookie|jwt)/i;

export function getAgentJwtSecret(): string {
  const secret = process.env.AGENT_JWT_SECRET || process.env.JWT_SECRET;
  if (!secret) {
    throw new Error('JWT_SECRET / AGENT_JWT_SECRET is not configured.');
  }
  return secret;
}

export function generateClientId(): string {
  return `ag_${crypto.randomBytes(8).toString('hex')}`;
}

export function generateClientSecret(): string {
  return `sk_cacao_${crypto.randomBytes(24).toString('hex')}`;
}

export function getSecretPrefix(secret: string): string {
  return `${secret.slice(0, 12)}...${secret.slice(-4)}`;
}

export async function hashSecret(secret: string): Promise<string> {
  return bcrypt.hash(secret, 10);
}

export async function verifySecret(secret: string, hash: string): Promise<boolean> {
  return bcrypt.compare(secret, hash);
}

export interface AgentTokenPayload {
  type: 'agent';
  agentId: string;
  clientId: string;
  scopes: string[];
  tokenVersion: number;
  jti: string;
}

export function signAgentToken(agent: {
  id: string;
  clientId: string;
  scopes: string[];
  tokenVersion: number;
}): { accessToken: string; expiresIn: number; jti: string } {
  const jti = crypto.randomUUID();
  const payload: AgentTokenPayload = {
    type: 'agent',
    agentId: agent.id,
    clientId: agent.clientId,
    scopes: agent.scopes,
    tokenVersion: agent.tokenVersion,
    jti,
  };
  const accessToken = jwt.sign(payload, getAgentJwtSecret(), {
    expiresIn: AGENT_TOKEN_TTL_SECONDS,
    issuer: AGENT_JWT_ISSUER,
    audience: AGENT_JWT_AUDIENCE,
  });
  return { accessToken, expiresIn: AGENT_TOKEN_TTL_SECONDS, jti };
}

export function verifyAgentToken(token: string): AgentTokenPayload {
  const decoded = jwt.verify(token, getAgentJwtSecret(), {
    issuer: AGENT_JWT_ISSUER,
    audience: AGENT_JWT_AUDIENCE,
  }) as Partial<AgentTokenPayload>;

  if (
    !decoded ||
    decoded.type !== 'agent' ||
    typeof decoded.agentId !== 'string' ||
    typeof decoded.clientId !== 'string' ||
    typeof decoded.tokenVersion !== 'number'
  ) {
    throw new Error('Invalid agent token payload');
  }
  return decoded as AgentTokenPayload;
}

export function normalizeIp(rawIp: string | undefined): string {
  if (!rawIp) return '';
  const first = rawIp.split(',')[0].trim();
  return first.replace(/^::ffff:/, '');
}

// Sliding window in-memory rate limiter per agent credential
const rateBuckets = new Map<string, number[]>();

export function checkAgentRateLimit(
  agentId: string,
  limitPerMinute: number
): { allowed: boolean; retryAfterSec: number; remaining: number } {
  const limit = Math.max(1, limitPerMinute || 60);
  const now = Date.now();
  const windowStart = now - 60_000;
  const timestamps = (rateBuckets.get(agentId) || []).filter((t) => t > windowStart);

  if (timestamps.length >= limit) {
    const oldest = timestamps[0];
    const retryAfterSec = Math.max(1, Math.ceil((oldest + 60_000 - now) / 1000));
    rateBuckets.set(agentId, timestamps);
    return { allowed: false, retryAfterSec, remaining: 0 };
  }

  timestamps.push(now);
  rateBuckets.set(agentId, timestamps);
  return { allowed: true, retryAfterSec: 0, remaining: Math.max(0, limit - timestamps.length) };
}

export function sanitizeForAudit(input: unknown, depth = 0): unknown {
  if (input === null || input === undefined) return null;
  if (depth > 3) return '[truncated]';
  if (typeof input === 'string') {
    return input.length > 200 ? `${input.slice(0, 200)}…` : input;
  }
  if (typeof input === 'number' || typeof input === 'boolean') return input;
  if (Array.isArray(input)) {
    return input.slice(0, 15).map((item) => sanitizeForAudit(item, depth + 1));
  }
  if (typeof input === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(input as Record<string, unknown>).slice(0, 25)) {
      if (SENSITIVE_KEY_RE.test(k)) {
        out[k] = '[REDACTED]';
      } else {
        out[k] = sanitizeForAudit(v, depth + 1);
      }
    }
    return out;
  }
  return String(input);
}

export async function recordAgentAuditLog(entry: {
  agentId?: string | null;
  agentName?: string | null;
  clientId?: string | null;
  method: string;
  path: string;
  scopeUsed?: string | null;
  entity?: string | null;
  entityId?: string | null;
  statusCode: number;
  success: boolean;
  dryRun?: boolean;
  ip?: string | null;
  durationMs?: number | null;
  requestSummary?: unknown;
  errorMessage?: string | null;
}) {
  try {
    await prisma.agentAuditLog.create({
      data: {
        agentId: entry.agentId ?? null,
        agentName: entry.agentName ?? null,
        clientId: entry.clientId ?? null,
        method: entry.method,
        path: entry.path,
        scopeUsed: entry.scopeUsed ?? null,
        entity: entry.entity ?? null,
        entityId: entry.entityId ?? null,
        statusCode: entry.statusCode,
        success: entry.success,
        dryRun: Boolean(entry.dryRun),
        ip: entry.ip ?? null,
        durationMs: entry.durationMs ?? null,
        requestSummary:
          entry.requestSummary !== undefined
            ? (sanitizeForAudit(entry.requestSummary) as any)
            : undefined,
        errorMessage: entry.errorMessage ? String(entry.errorMessage).slice(0, 500) : null,
      },
    });
  } catch (err) {
    console.error('[AgentAuditLog] Failed to record audit entry:', (err as Error)?.message);
  }
}
