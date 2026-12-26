const dns = require('node:dns').promises;
const net = require('node:net');

function isPrivateIpv4(ip) {
  const parts = ip.split('.').map(Number);
  if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) {
    return true;
  }

  const [a, b] = parts;
  if (a === 0) return true;
  if (a === 10) return true;
  if (a === 100 && b >= 64 && b <= 127) return true;
  if (a === 127) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a >= 224) return true;
  return false;
}

function extractMappedIpv4(ip) {
  const lower = ip.toLowerCase();
  if (!lower.startsWith('::ffff:')) return null;

  const rest = lower.slice(7);
  if (net.isIPv4(rest)) return rest;

  const hexParts = rest.split(':');
  if (hexParts.length === 2) {
    const high = Number.parseInt(hexParts[0], 16);
    const low = Number.parseInt(hexParts[1], 16);
    if (!Number.isNaN(high) && !Number.isNaN(low)) {
      return `${(high >> 8) & 255}.${high & 255}.${(low >> 8) & 255}.${low & 255}`;
    }
  }
  return null;
}

function isPrivateIp(address) {
  const normalized = address.toLowerCase().replace(/^\[|\]$/g, '');
  const version = net.isIP(normalized);

  if (version === 4) {
    return isPrivateIpv4(normalized);
  }

  if (version === 6) {
    const mappedV4 = extractMappedIpv4(normalized);
    if (mappedV4) return isPrivateIpv4(mappedV4);

    if (normalized === '::' || normalized === '::1') return true;
    const firstHextet = Number.parseInt(normalized.split(':')[0] || '0', 16);
    if (firstHextet >= 0xfc00 && firstHextet <= 0xfdff) return true;
    if (firstHextet >= 0xfe80 && firstHextet <= 0xfebf) return true;
    if (firstHextet >= 0xff00) return true;
    return false;
  }

  return true;
}

function isBlockedHostname(hostname) {
  const lower = hostname.toLowerCase().replace(/\.$/, '');
  return (
    lower === 'localhost' ||
    lower.endsWith('.localhost') ||
    lower.endsWith('.local') ||
    lower === 'metadata.google.internal'
  );
}

// Validate the resolved IP (not just the hostname) to block DNS aliases pointing to internal networks.
async function validateMonitorUrl(rawUrl, options = {}) {
  const lookup = options.lookup || ((host) => dns.lookup(host, { all: true }));

  let parsed;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return { ok: false, reason: 'Invalid URL format' };
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return { ok: false, reason: 'Only http and https URLs are allowed' };
  }

  const hostname = parsed.hostname.replace(/^\[|\]$/g, '');
  if (!hostname || isBlockedHostname(hostname)) {
    return { ok: false, reason: 'Target host is not allowed' };
  }

  if (net.isIP(hostname)) {
    if (isPrivateIp(hostname)) {
      return { ok: false, reason: 'Private or reserved IP addresses are not allowed' };
    }
    return { ok: true, url: parsed.href, addresses: [hostname] };
  }

  let records;
  try {
    records = await lookup(hostname);
  } catch {
    return { ok: false, reason: 'Could not resolve target hostname' };
  }

  if (!Array.isArray(records) || records.length === 0) {
    return { ok: false, reason: 'Could not resolve target hostname' };
  }

  for (const record of records) {
    if (isPrivateIp(record.address)) {
      return { ok: false, reason: 'Target resolves to a private or reserved IP address' };
    }
  }

  return {
    ok: true,
    url: parsed.href,
    addresses: records.map((r) => r.address),
  };
}

module.exports = {
  isPrivateIp,
  validateMonitorUrl,
};
