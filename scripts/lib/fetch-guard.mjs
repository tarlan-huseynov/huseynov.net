/**
 * Guarded fetch for build-time enrichment.
 *
 * Content from these hosts is untrusted input. This module enforces the
 * limits CLAUDE.md section 6 requires: an explicit HTTPS host allowlist,
 * redirect targets revalidated against it, blocked private/link-local and
 * cloud metadata addresses, and time, size and content-type ceilings.
 */
import { lookup } from 'node:dns/promises';
import { isIP } from 'node:net';

const DEFAULT_TIMEOUT_MS = 15_000;
const DEFAULT_MAX_BYTES = 2_000_000;
const MAX_REDIRECTS = 3;

/** RFC1918, loopback, link-local, CGNAT, and the cloud metadata address. */
function isBlockedAddress(ip) {
  if (isIP(ip) === 6) {
    const v = ip.toLowerCase();
    if (v === '::1' || v === '::') return true;
    if (v.startsWith('fe80:') || v.startsWith('fc') || v.startsWith('fd')) return true;
    // IPv4-mapped IPv6, e.g. ::ffff:169.254.169.254
    const m = v.match(/::ffff:(\d+\.\d+\.\d+\.\d+)$/);
    if (m) return isBlockedAddress(m[1]);
    return false;
  }
  const p = ip.split('.').map(Number);
  if (p.length !== 4 || p.some((n) => Number.isNaN(n))) return true;
  const [a, b] = p;
  if (a === 0 || a === 10 || a === 127) return true;
  if (a === 169 && b === 254) return true; // link-local + 169.254.169.254 metadata
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT
  if (a >= 224) return true; // multicast and reserved
  return false;
}

async function assertSafeUrl(raw, allowedHosts) {
  let url;
  try {
    url = new URL(raw);
  } catch {
    throw new Error(`Malformed URL: ${raw}`);
  }
  if (url.protocol !== 'https:') throw new Error(`Refused non-HTTPS URL: ${raw}`);
  if (!allowedHosts.includes(url.hostname)) {
    throw new Error(`Host not on allowlist: ${url.hostname}`);
  }
  const results = await lookup(url.hostname, { all: true });
  for (const { address } of results) {
    if (isBlockedAddress(address)) {
      throw new Error(`Host ${url.hostname} resolves to a blocked address ${address}`);
    }
  }
  return url;
}

export async function guardedFetch(rawUrl, {
  allowedHosts,
  timeoutMs = DEFAULT_TIMEOUT_MS,
  maxBytes = DEFAULT_MAX_BYTES,
  accept = 'application/json',
  expectContentType = /json/i,
} = {}) {
  if (!Array.isArray(allowedHosts) || allowedHosts.length === 0) {
    throw new Error('guardedFetch requires an explicit allowlist');
  }

  let current = rawUrl;
  for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
    // Revalidated on every hop, so a redirect cannot escape the allowlist.
    const url = await assertSafeUrl(current, allowedHosts);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    let res;
    try {
      res = await fetch(url, {
        redirect: 'manual',
        signal: controller.signal,
        headers: { accept, 'user-agent': 'huseynov.net-content-sync' },
      });
    } finally {
      clearTimeout(timer);
    }

    if (res.status >= 300 && res.status < 400) {
      const loc = res.headers.get('location');
      if (!loc) throw new Error(`Redirect with no location from ${url}`);
      current = new URL(loc, url).toString();
      continue;
    }
    if (!res.ok) {
      const err = new Error(`HTTP ${res.status} from ${url}`);
      err.status = res.status;
      throw err;
    }

    const ct = res.headers.get('content-type') ?? '';
    if (expectContentType && !expectContentType.test(ct)) {
      throw new Error(`Unexpected content-type "${ct}" from ${url}`);
    }
    const declared = Number(res.headers.get('content-length') ?? '0');
    if (declared > maxBytes) {
      throw new Error(`Response too large (${declared} bytes) from ${url}`);
    }

    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.byteLength > maxBytes) {
      throw new Error(`Response exceeded ${maxBytes} bytes from ${url}`);
    }
    return { buffer: buf, contentType: ct, url: url.toString() };
  }
  throw new Error(`Too many redirects starting at ${rawUrl}`);
}
