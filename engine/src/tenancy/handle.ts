// The whole request pipeline, with its inputs passed in so tests can drive it.
import { NextResponse, type NextRequest } from "next/server";
import { contentSecurityPolicy, newNonce, setSecurityHeaders } from "@/security/headers";
import { approvalOf } from "@/sites/approval";
import { isCleared } from "@/sites/employer";
import type { DomainMap, SiteConfig } from "@/sites/schema";
import { resolveHost, type TenancyEnv } from "./resolve";

export interface Deps {
  domains: DomainMap;
  sites: Record<string, SiteConfig>;
  env: TenancyEnv & { NODE_ENV?: string };
  log?: (line: string) => void;
}

/** Served as they are. Everything else is a page and goes to a language tree. */
const ASSET = /^\/(?:(?:_next|shared|templates)\/|(?:theme\.css|favicon\.svg|robots\.txt|sitemap\.xml)$)/;
const NOINDEX = "noindex, nofollow";
const PAGES = new Set(["/", "/careers", "/contact", "/privacy", "/sms-terms"]);

/**
 * Does this site have a page at this address (language prefix removed)? A position's address is
 * copy: it exists only once the position's stamp matches, or in the preview draft view.
 */
function hasPage(site: SiteConfig, path: string, draft: boolean): boolean {
  if (PAGES.has(path)) return true;
  const standing = approvalOf(site);
  return site.vacancies.some(
    (v) => v.public && path === `/jobs/${v.slug}` && (draft || standing.get(`vacancies.${v.slug}`)?.status === "approved"),
  );
}

export function handle(request: NextRequest, deps: Deps): NextResponse {
  const nonce = newNonce();
  const csp = contentSecurityPolicy(nonce, deps.env.NODE_ENV === "development");
  const finish = (response: NextResponse, indexable: boolean) => {
    setSecurityHeaders(response.headers, csp);
    if (!indexable) response.headers.set("X-Robots-Tag", NOINDEX);
    return response;
  };

  // Only Host. X-Forwarded-Host is whatever the client says it is.
  const found = resolveHost(request.headers.get("host"), deps.domains, Object.keys(deps.sites), deps.env);

  const bareNotFound = () =>
    finish(
      new NextResponse("Not found", { status: 404, headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" } }),
      false,
    );
  if (found.kind === "unknown") return bareNotFound();

  const { pathname, search } = request.nextUrl;

  if (found.kind === "redirect") {
    // The Location header names the company's host: only a cleared site may send it.
    const owner = deps.sites[found.site];
    if (!owner || !isCleared(owner)) return bareNotFound();
    const target = new URL(`https://${found.host}`);
    target.pathname = pathname;
    target.search = search;
    return finish(NextResponse.redirect(target, 301), true);
  }

  const config = deps.sites[found.site]!;
  const indexable = !found.preview && isCleared(config);

  const headers = new Headers(request.headers);
  for (const name of [...headers.keys()]) {
    if (name.startsWith("x-engine-") || name === "x-nonce" || name.startsWith("content-security-policy")) headers.delete(name);
  }
  headers.set("x-engine-site", found.site);
  headers.set("x-engine-indexable", indexable ? "1" : "0");
  // Unapproved copy shows only on the preview draft, and never when Vercel says production:
  // stricter than the preview-host rule, which lets a production project on a .vercel.app URL through.
  const showDraft = found.preview && deps.env.ENGINE_SHOW_UNAPPROVED === "1" && deps.env.VERCEL_ENV !== "production";
  headers.set("x-engine-draft", showDraft ? "1" : "0");
  headers.set("x-nonce", nonce);
  headers.set("content-security-policy", csp); // Next reads the nonce from here

  const asset = ASSET.test(pathname);
  const spanish = config.i18n.es && (pathname === "/es" || pathname.startsWith("/es/"));
  const path = spanish ? pathname.slice(3) || "/" : pathname;
  const locale = spanish ? "es" : "en";

  let response: NextResponse;
  const url = request.nextUrl.clone();
  if (asset) {
    response = NextResponse.next({ request: { headers } });
  } else if (!hasPage(config, path, showDraft)) {
    // Rendered as an ordinary page: Next's own notFound() arrives empty without scripts.
    url.pathname = `/${locale}/page-not-found`;
    response = NextResponse.rewrite(url, { status: 404, request: { headers } });
  } else if (spanish) {
    response = NextResponse.next({ request: { headers } });
  } else {
    url.pathname = path === "/" ? "/en" : `/en${path}`;
    response = NextResponse.rewrite(url, { request: { headers } });
  }

  // The site key goes to the server log, never into a response header.
  if (!asset) deps.log?.(JSON.stringify({ event: "engine.page", site: found.site, preview: found.preview, path: pathname }));
  return finish(response, indexable);
}
