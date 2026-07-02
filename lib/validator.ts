import { z } from "zod";
import { promises as dns } from "node:dns";
import { InvalidUrlError } from "./errors";

const ALLOWED_HOSTNAMES = new Set(["chatgpt.com", "chat.openai.com"]);
const SHARE_PATH_PATTERN = /^\/share\/[a-zA-Z0-9-]{8,}\/?$/;

export const generateRequestSchema = z.object({
  url: z.string().trim().min(1, "URL is required").max(2048, "URL is too long"),
});

export type GenerateRequest = z.infer<typeof generateRequestSchema>;

/**
 * Parses and validates that a URL is a well-formed, public ChatGPT shared-conversation
 * link. This allowlist (hostname + path shape) is the primary SSRF defense: the crawler
 * will only ever navigate to URLs that pass this check.
 */
export function parseChatGptShareUrl(rawUrl: string): URL {
  let url: URL;
  try {
    url = new URL(rawUrl);
  } catch {
    throw new InvalidUrlError();
  }

  if (url.protocol !== "https:") {
    throw new InvalidUrlError("Only https:// URLs are supported.");
  }

  if (!ALLOWED_HOSTNAMES.has(url.hostname.toLowerCase())) {
    throw new InvalidUrlError(
      "Only public ChatGPT share links (https://chatgpt.com/share/...) are supported.",
    );
  }

  if (!SHARE_PATH_PATTERN.test(url.pathname)) {
    throw new InvalidUrlError(
      "The URL does not look like a ChatGPT share link, e.g. https://chatgpt.com/share/xxxxxxxx",
    );
  }

  // Strip query/fragment noise so identical conversations dedupe cleanly for caching/rate-limiting.
  return new URL(`${url.protocol}//${url.hostname}${url.pathname}`);
}

const PRIVATE_IPV4_RANGES: Array<[number, number]> = [
  [ipToInt("10.0.0.0"), ipToInt("10.255.255.255")],
  [ipToInt("127.0.0.0"), ipToInt("127.255.255.255")],
  [ipToInt("169.254.0.0"), ipToInt("169.254.255.255")],
  [ipToInt("172.16.0.0"), ipToInt("172.31.255.255")],
  [ipToInt("192.168.0.0"), ipToInt("192.168.255.255")],
  [ipToInt("0.0.0.0"), ipToInt("0.255.255.255")],
];

function ipToInt(ip: string): number {
  return ip
    .split(".")
    .reduce((acc, octet) => (acc << 8) + Number(octet), 0) >>> 0;
}

function isPrivateIpv4(ip: string): boolean {
  const value = ipToInt(ip);
  return PRIVATE_IPV4_RANGES.some(([start, end]) => value >= start && value <= end);
}

function isPrivateIpv6(ip: string): boolean {
  const normalized = ip.toLowerCase();
  return (
    normalized === "::1" ||
    normalized.startsWith("fe80:") ||
    normalized.startsWith("fc") ||
    normalized.startsWith("fd")
  );
}

/**
 * Defense-in-depth against DNS rebinding: resolves the allowlisted hostname and rejects
 * it if it points at a private/loopback/link-local address instead of a real public IP.
 */
export async function assertResolvesToPublicAddress(hostname: string): Promise<void> {
  let addresses: string[];
  try {
    const results = await dns.lookup(hostname, { all: true });
    addresses = results.map((r) => r.address);
  } catch {
    throw new InvalidUrlError("Could not resolve the host for the given URL.");
  }

  if (addresses.length === 0) {
    throw new InvalidUrlError("Could not resolve the host for the given URL.");
  }

  const hasPrivateAddress = addresses.some((address) =>
    address.includes(":") ? isPrivateIpv6(address) : isPrivateIpv4(address),
  );

  if (hasPrivateAddress) {
    throw new InvalidUrlError("This host resolves to a private network address and cannot be crawled.");
  }
}
