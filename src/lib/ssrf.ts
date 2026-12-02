import dns from "dns/promises";
import net from "net";

export class SsrfError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SsrfError";
  }
}

const BLOCKED_HOSTNAMES = new Set([
  "localhost",
  "localhost.localdomain",
  "0.0.0.0",
  "::1",
  "metadata.google.internal",
  "metadata",
]);

export function isPrivateIp(ip: string): boolean {
  const cleaned = ip.replace(/^\[|\]$/g, "").toLowerCase();

  // Handle IPv4-mapped IPv6 addresses like ::ffff:127.0.0.1
  if (cleaned.startsWith("::ffff:")) {
    const mapped = cleaned.slice(7);
    if (net.isIPv4(mapped)) {
      return isPrivateIp(mapped);
    }
  }

  if (net.isIPv4(cleaned)) {
    const parts = cleaned.split(".").map(Number);
    if (parts.length !== 4 || parts.some((n) => Number.isNaN(n) || n < 0 || n > 255)) {
      return true;
    }
    const [a, b] = parts;
    // 0.0.0.0/8 (current network)
    if (a === 0) return true;
    // 10.0.0.0/8 (RFC1918)
    if (a === 10) return true;
    // 100.64.0.0/10 (CGNAT / Shared Address Space)
    if (a === 100 && b >= 64 && b <= 127) return true;
    // 127.0.0.0/8 (loopback)
    if (a === 127) return true;
    // 169.254.0.0/16 (link-local & cloud metadata)
    if (a === 169 && b === 254) return true;
    // 172.16.0.0/12 (RFC1918)
    if (a === 172 && b >= 16 && b <= 31) return true;
    // 192.168.0.0/16 (RFC1918)
    if (a === 192 && b === 168) return true;
    // 224.0.0.0/4 multicast & 240.0.0.0/4 reserved
    if (a >= 224) return true;
    return false;
  }

  if (net.isIPv6(cleaned)) {
    if (cleaned === "::" || cleaned === "::1") return true;
    // Unique local fc00::/7 (fc.. or fd..)
    if (cleaned.startsWith("fc") || cleaned.startsWith("fd")) return true;
    // Link-local fe80::/10
    if (/^fe[89ab]/.test(cleaned)) return true;
    // Multicast ff00::/8
    if (cleaned.startsWith("ff")) return true;
    return false;
  }

  return false;
}

export function validatePublicUrlSyntax(rawUrl: string): URL {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    throw new SsrfError("Invalid URL format. Include https:// or http://.");
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new SsrfError(`Blocked protocol "${parsed.protocol}". Only http and https are allowed.`);
  }

  if (parsed.username || parsed.password) {
    throw new SsrfError("URLs with embedded credentials are not allowed.");
  }

  const hostname = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (!hostname) {
    throw new SsrfError("URL must include a hostname.");
  }

  if (
    BLOCKED_HOSTNAMES.has(hostname) ||
    hostname.endsWith(".localhost") ||
    hostname.endsWith(".local") ||
    hostname.endsWith(".internal")
  ) {
    throw new SsrfError(`Blocked internal hostname "${hostname}".`);
  }

  if (net.isIP(hostname) && isPrivateIp(hostname)) {
    throw new SsrfError(`Blocked private or loopback IP address "${hostname}".`);
  }

  return parsed;
}

export async function assertSafeUrl(
  rawUrl: string,
  options?: { resolveDns?: boolean }
): Promise<URL> {
  const parsed = validatePublicUrlSyntax(rawUrl);
  const hostname = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, "");

  if (options?.resolveDns && !net.isIP(hostname)) {
    try {
      const addresses = await dns.lookup(hostname, { all: true });
      for (const addr of addresses) {
        if (isPrivateIp(addr.address)) {
          throw new SsrfError(
            `Hostname "${hostname}" resolves to private IP "${addr.address}".`
          );
        }
      }
    } catch (err) {
      if (err instanceof SsrfError) throw err;
      throw new SsrfError(`Could not resolve hostname "${hostname}".`);
    }
  }

  return parsed;
}
