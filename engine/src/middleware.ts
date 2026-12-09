import type { NextRequest } from "next/server";
import { domainSource, siteSources } from "@sites/registry";
import type { DomainMap, SiteConfig } from "@/sites/schema";
import { handle } from "@/tenancy/handle";

export function middleware(request: NextRequest) {
  return handle(request, {
    domains: domainSource as DomainMap,
    sites: siteSources as unknown as Record<string, SiteConfig>,
    env: process.env,
    log: console.log,
  });
}

// Node runtime, so the environment is read when a request arrives, not at build.
export const config = { runtime: "nodejs", matcher: "/:path*" };
