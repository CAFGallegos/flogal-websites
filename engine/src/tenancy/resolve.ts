// Host header to company site. Pure, so every branch is testable.
import type { DomainMap } from "@/sites/schema";

export interface TenancyEnv {
  ENGINE_PREVIEW_SITE?: string;
  /** "1" shows unapproved copy, banded, on the preview draft. Never in production. */
  ENGINE_SHOW_UNAPPROVED?: string;
  VERCEL?: string;
  VERCEL_ENV?: string;
  VERCEL_PROJECT_PRODUCTION_URL?: string;
}

export type Resolution =
  | { kind: "site"; site: string; preview: boolean }
  | { kind: "redirect"; host: string; site: string }
  | { kind: "unknown" };

const UNKNOWN: Resolution = { kind: "unknown" };
const LOOPBACK = new Set(["localhost", "127.0.0.1", "[::1]"]);

/** Lowercase, no port, no trailing dot. null for anything that is not a plain host. */
export function normalizeHost(raw: string | null): string | null {
  if (!raw) return null;
  const value = raw.toLowerCase();
  const match =
    /^(\[[0-9a-f:.]+\])(?::\d{1,5})?$/.exec(value) ?? /^([a-z0-9-]+(?:\.[a-z0-9-]+)*)\.?(?::\d{1,5})?$/.exec(value);
  return match?.[1] ?? null;
}

/**
 * The preview draft answers on an unmapped host only where nobody outside can be
 * expected: Vercel preview and development, production while the project has no
 * custom domain, or a loopback host off Vercel. Anything unclear is a no.
 */
function previewAllowed(host: string, env: TenancyEnv): boolean {
  switch (env.VERCEL_ENV) {
    case "preview":
    case "development":
      return true;
    case "production":
      return Boolean(env.VERCEL_PROJECT_PRODUCTION_URL?.endsWith(".vercel.app"));
    case undefined:
    case "":
      return !env.VERCEL && LOOPBACK.has(host);
    default:
      return false;
  }
}

export function resolveHost(raw: string | null, domains: DomainMap, siteKeys: string[], env: TenancyEnv): Resolution {
  const host = normalizeHost(raw);
  if (!host) return UNKNOWN;

  const entry = Object.hasOwn(domains, host) ? domains[host] : undefined;
  if (entry) {
    if (!siteKeys.includes(entry.site)) return UNKNOWN;
    if (entry.kind === "canonical") return { kind: "site", site: entry.site, preview: false };
    const canonical = Object.keys(domains).find((h) => domains[h]!.site === entry.site && domains[h]!.kind === "canonical");
    return canonical ? { kind: "redirect", host: canonical, site: entry.site } : UNKNOWN;
  }

  const draft = env.ENGINE_PREVIEW_SITE;
  if (draft && siteKeys.includes(draft) && previewAllowed(host, env)) return { kind: "site", site: draft, preview: true };
  return UNKNOWN;
}
