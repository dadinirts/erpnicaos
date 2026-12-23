import crypto from 'node:crypto';
import dns from 'node:dns';
import fs from 'node:fs/promises';
import http from 'node:http';
import https from 'node:https';
import net from 'node:net';
import path from 'node:path';

import { getPublicUploadsDir } from '@/config/uploads';

export const MAX_PRODUCT_IMAGE_BYTES = 5 * 1024 * 1024;
export const MAX_REMOTE_REDIRECTS = 3;
export const REMOTE_TIMEOUT_MS = 10_000;

const MIME_EXTENSIONS: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

const ALLOWED_MIMES = new Set(Object.keys(MIME_EXTENSIONS));

export function detectImageMime(buffer: Buffer): string | null {
  if (!buffer || buffer.length < 12) return null;
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return 'image/jpeg';
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return 'image/png';
  }
  if (
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'image/webp';
  }
  return null;
}

export function isAllowedImageMime(mime: string | undefined | null): boolean {
  return typeof mime === 'string' && ALLOWED_MIMES.has(mime.toLowerCase());
}

export function isPrivateIp(ip: string): boolean {
  const family = net.isIP(ip);
  if (family === 4) {
    const parts = ip.split('.').map((part) => Number(part));
    if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) return true;
    const [a, b] = parts;
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 192 && b === 0 && (parts[2] === 0 || parts[2] === 2)) return true;
    if (a === 198 && (b === 18 || b === 19)) return true;
    if (a === 198 && b === 51 && parts[2] === 100) return true;
    if (a === 203 && b === 0 && parts[2] === 113) return true;
    if (a >= 224) return true;
    return false;
  }
  if (family === 6) {
    const normalized = ip.toLowerCase();
    if (normalized === '::' || normalized === '::1') return true;
    const lower = normalized.replace(/^\[|\]$/g, '');
    if (lower.startsWith('::ffff:')) {
      const mapped = lower.slice('::ffff:'.length);
      if (net.isIP(mapped) === 4) return isPrivateIp(mapped);
    }
    if (lower.startsWith('fc') || lower.startsWith('fd')) return true;
    if (lower.startsWith('fe8') || lower.startsWith('fe9') || lower.startsWith('fea') || lower.startsWith('feb')) {
      return true;
    }
    if (lower.startsWith('ff')) return true;
    if (lower.startsWith('2001:db8')) return true;
    return false;
  }
  return true;
}

function safeLookup(
  hostname: string,
  options: dns.LookupAllOptions | dns.LookupOptions,
  callback: (err: NodeJS.ErrnoException | null, address?: any, family?: number) => void
) {
  const wantAll = Boolean((options as { all?: boolean })?.all);
  dns.lookup(hostname, { ...options, all: true, verbatim: true }, (err, addresses: dns.LookupAddress[]) => {
    if (err) return callback(err);
    const safe = addresses.filter((entry) => !isPrivateIp(entry.address));
    if (safe.length === 0 || safe.length !== addresses.length) {
      const blocked = new Error('Remote host resolves to a private or reserved address');
      (blocked as NodeJS.ErrnoException).code = 'EACCES';
      return callback(blocked);
    }
    if (wantAll) return callback(null, safe);
    const first = safe[0];
    return callback(null, first.address, first.family);
  });
}

export function parseRemoteImageUrl(raw: unknown): URL {
  if (typeof raw !== 'string' || !raw.trim()) {
    throw new Error('Image URL is required');
  }
  let parsed: URL;
  try {
    parsed = new URL(raw.trim());
  } catch {
    throw new Error('Invalid image URL');
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('Only http and https image URLs are allowed');
  }
  if (parsed.username || parsed.password) {
    throw new Error('Image URL must not contain credentials');
  }
  if (!parsed.hostname) {
    throw new Error('Invalid image URL host');
  }
  if (parsed.port && parsed.port !== '80' && parsed.port !== '443') {
    throw new Error('Image URL port is not allowed');
  }
  return parsed;
}

async function assertHostIsPublic(hostname: string): Promise<void> {
  const literalFamily = net.isIP(hostname);
  if (literalFamily) {
    if (isPrivateIp(hostname)) throw new Error('Remote host is a private or reserved address');
    return;
  }
  if (hostname.toLowerCase() === 'localhost' || hostname.toLowerCase().endsWith('.local')) {
    throw new Error('Remote host is not allowed');
  }
  const addresses = await dns.promises.lookup(hostname, { all: true, verbatim: true });
  if (addresses.length === 0) throw new Error('Remote host could not be resolved');
  if (addresses.some((entry) => isPrivateIp(entry.address))) {
    throw new Error('Remote host resolves to a private or reserved address');
  }
}

async function downloadOnce(url: URL): Promise<{ buffer: Buffer; contentType: string | null; location?: string; status: number }> {
  await assertHostIsPublic(url.hostname);
  return new Promise((resolve, reject) => {
    const transport = url.protocol === 'https:' ? https : http;
    const req = transport.request(
      url,
      {
        method: 'GET',
        headers: {
          Accept: 'image/jpeg,image/png,image/webp,*/*;q=0.1',
          'User-Agent': 'ERP-NICAOS/1.0 (product image importer)',
        },
        lookup: safeLookup as any,
      },
      (res) => {
        const status = res.statusCode || 0;
        if ([301, 302, 303, 307, 308].includes(status)) {
          const location = res.headers.location;
          res.resume();
          if (!location) {
            reject(new Error('Redirect without location'));
            return;
          }
          resolve({ buffer: Buffer.alloc(0), contentType: null, location, status });
          return;
        }
        if (status !== 200) {
          res.resume();
          reject(new Error(`Remote server responded with HTTP ${status}`));
          return;
        }
        const contentType = String(res.headers['content-type'] || '').split(';')[0].trim().toLowerCase() || null;
        if (contentType && contentType !== 'application/octet-stream' && !isAllowedImageMime(contentType)) {
          res.resume();
          reject(new Error('Remote content is not an allowed image type'));
          return;
        }
        const declaredLength = Number(res.headers['content-length'] || 0);
        if (declaredLength > MAX_PRODUCT_IMAGE_BYTES) {
          res.destroy();
          reject(new Error('Remote image exceeds size limit'));
          return;
        }
        const chunks: Buffer[] = [];
        let total = 0;
        res.on('data', (chunk: Buffer) => {
          total += chunk.length;
          if (total > MAX_PRODUCT_IMAGE_BYTES) {
            res.destroy();
            reject(new Error('Remote image exceeds size limit'));
            return;
          }
          chunks.push(chunk);
        });
        res.on('end', () => resolve({ buffer: Buffer.concat(chunks), contentType, status }));
        res.on('error', reject);
      }
    );
    req.setTimeout(REMOTE_TIMEOUT_MS, () => {
      req.destroy(new Error('Remote image request timed out'));
    });
    req.on('error', reject);
    req.end();
  });
}

export async function fetchRemoteImage(rawUrl: unknown): Promise<{ buffer: Buffer; mime: string }> {
  let current = parseRemoteImageUrl(rawUrl);
  for (let attempt = 0; attempt <= MAX_REMOTE_REDIRECTS; attempt += 1) {
    const result = await downloadOnce(current);
    if (result.location) {
      if (attempt === MAX_REMOTE_REDIRECTS) throw new Error('Too many redirects');
      try {
        const next = new URL(result.location, current);
        current = parseRemoteImageUrl(next.toString());
      } catch {
        throw new Error('Invalid redirect URL');
      }
      continue;
    }
    const mime = detectImageMime(result.buffer);
    if (!mime || !isAllowedImageMime(mime)) {
      throw new Error('Downloaded file is not a valid JPEG, PNG or WebP image');
    }
    if (result.contentType && result.contentType !== 'application/octet-stream' && result.contentType !== mime) {
      throw new Error('Downloaded image type does not match its content type');
    }
    return { buffer: result.buffer, mime };
  }
  throw new Error('Too many redirects');
}

export async function saveProductImage(
  buffer: Buffer,
  claimedMime?: string
): Promise<{ fileName: string; relativePath: string; publicPath: string }> {
  const mime = detectImageMime(buffer);
  if (!mime) {
    throw new Error('Invalid image file');
  }
  if (claimedMime && isAllowedImageMime(claimedMime) && claimedMime.toLowerCase() !== mime) {
    throw new Error('Image content does not match its declared type');
  }
  const ext = MIME_EXTENSIONS[mime];
  const fileName = `${crypto.randomUUID()}.${ext}`;
  const dir = getPublicUploadsDir('products/images');
  const absolutePath = path.join(dir, fileName);
  await fs.writeFile(absolutePath, buffer, { mode: 0o644 });
  return {
    fileName,
    relativePath: `products/images/${fileName}`,
    publicPath: `/public/products/images/${fileName}`,
  };
}

export function buildPublicFileUrl(
  options: { protocol?: string; host?: string },
  publicPath: string
): string {
  const configuredBase = String(process.env.PUBLIC_FILE_BASE_URL || '').trim();
  if (configuredBase) {
    return `${configuredBase.replace(/\/+$/, '')}${publicPath}`;
  }
  const protocol = options.protocol || 'https';
  const host = options.host || 'localhost';
  return `${protocol}://${host}${publicPath}`;
}

module.exports = {
  MAX_PRODUCT_IMAGE_BYTES,
  detectImageMime,
  isAllowedImageMime,
  isPrivateIp,
  parseRemoteImageUrl,
  fetchRemoteImage,
  saveProductImage,
  buildPublicFileUrl,
};
