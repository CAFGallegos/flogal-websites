import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";
import { handle, type Deps } from "@/tenancy/handle";
import { clearedSite, fixtureSite, stamp } from "../fixtures/site";

const deps = (site = fixtureSite(), env: Deps["env"] = {}): Deps => ({
  domains: { "jobs.quarrylane.test": { site: "zztest", kind: "canonical" }, "www.quarrylane.test": { site: "zztest", kind: "alias" } },
  sites: { zztest: site },
  env,
});
const request = (url: string, headers: Record<string, string> = {}) =>
  new NextRequest(url, { headers: { host: new URL(url).host, ...headers } });

/** Request headers the app will see, as Next encodes them on the response. */
const forwarded = (response: Response, name: string) => response.headers.get(`x-middleware-request-${name}`);
const rewrittenTo = (response: Response) => {
  const to = response.headers.get("x-middleware-rewrite");
  return to ? new URL(to).pathname + new URL(to).search : null;
};

describe("unknown host", () => {
  const response = handle(request("https://nobody.test/careers"), deps());

  it("is a bare 404 with no company hint", async () => {
    expect(response.status).toBe(404);
    expect(await response.text()).toBe("Not found");
    expect(response.headers.get("x-robots-tag")).toBe("noindex, nofollow");
    expect([...response.headers.values()].join(" ")).not.toMatch(/zztest|quarry/i);
  });

  it("still carries the security headers", () => {
    expect(response.headers.get("content-security-policy")).toContain("frame-ancestors 'none'");
  });
});

describe("alias", () => {
  it("answers a bare noindex 404 while the identity flag is off: no Location, no host", async () => {
    const response = handle(request("https://www.quarrylane.test/careers"), deps());
    expect(response.status).toBe(404);
    expect(response.headers.get("location")).toBeNull();
    expect(response.headers.get("x-robots-tag")).toBe("noindex, nofollow");
    expect(await response.text()).toBe("Not found");
    expect([...response.headers.values()].join(" ")).not.toMatch(/quarry|zztest/i);
  });

  it("301s to the canonical host, keeping path and query", () => {
    const response = handle(request("https://www.quarrylane.test/es/careers?utm_source=a%20b"), deps(clearedSite()));
    expect(response.status).toBe(301);
    expect(response.headers.get("location")).toBe("https://jobs.quarrylane.test/es/careers?utm_source=a%20b");
  });

  it("cannot be steered to another host by the path", () => {
    const response = handle(request("https://www.quarrylane.test//evil.test/x"), deps(clearedSite()));
    expect(new URL(response.headers.get("location")!).host).toBe("jobs.quarrylane.test");
  });
});

describe("unapproved copy (ENGINE_SHOW_UNAPPROVED)", () => {
  /** The draft header the app will see for a request to `url` under `env`. */
  const draftFor = (url: string, env: Deps["env"], site = fixtureSite(), headers: Record<string, string> = {}) =>
    forwarded(handle(request(url, headers), deps(site, env)), "x-engine-draft");
  const SHOW = { ENGINE_PREVIEW_SITE: "zztest", ENGINE_SHOW_UNAPPROVED: "1" };

  it("shows on the preview draft off Vercel, and on a Vercel preview or development deployment", () => {
    expect(draftFor("http://localhost:3000/", SHOW)).toBe("1");
    expect(draftFor("https://x-git-branch.vercel.app/", { ...SHOW, VERCEL: "1", VERCEL_ENV: "preview" })).toBe("1");
    expect(draftFor("https://x.vercel.app/", { ...SHOW, VERCEL: "1", VERCEL_ENV: "development" })).toBe("1");
  });

  it("is off unless the variable is exactly 1", () => {
    for (const value of [undefined, "", "0", "true", "yes", "1 ", " 1"]) {
      expect(draftFor("http://localhost:3000/", { ENGINE_PREVIEW_SITE: "zztest", ENGINE_SHOW_UNAPPROVED: value }), String(value)).toBe("0");
    }
  });

  it("is ignored in production, even on a .vercel.app production URL where the preview draft itself is served", () => {
    const production = { ...SHOW, VERCEL: "1", VERCEL_ENV: "production", VERCEL_PROJECT_PRODUCTION_URL: "flogal-sites.vercel.app" };
    const response = handle(request("https://flogal-sites.vercel.app/"), deps(fixtureSite(), production));
    expect(rewrittenTo(response)).toBe("/en"); // the preview draft is served here (OPS's .vercel.app rule) ...
    expect(forwarded(response, "x-engine-draft")).toBe("0"); // ... but never with unapproved copy
    expect(draftFor("https://jobs.quarrylane.test/", { ...production, VERCEL_PROJECT_PRODUCTION_URL: "jobs.quarrylane.test" })).toBe("0");
  });

  it("is ignored on a mapped domain, even with the variable set", () => {
    expect(draftFor("https://jobs.quarrylane.test/", SHOW, clearedSite())).toBe("0");
    expect(draftFor("https://jobs.quarrylane.test/", SHOW)).toBe("0");
  });

  it("cannot be switched on by a request header", () => {
    expect(draftFor("https://jobs.quarrylane.test/", {}, fixtureSite(), { "x-engine-draft": "1" })).toBe("0");
    expect(draftFor("http://localhost:3000/", { ENGINE_PREVIEW_SITE: "zztest" }, fixtureSite(), { "x-engine-draft": "1" })).toBe("0");
  });
});

describe("a known site", () => {
  it("rewrites to the language tree", () => {
    const on = (path: string) => rewrittenTo(handle(request(`https://jobs.quarrylane.test${path}`), deps(stamp(fixtureSite(), "vacancies.class-a-driver"))));
    expect(on("/")).toBe("/en");
    expect(on("/careers?ref=x")).toBe("/en/careers?ref=x");
    expect(on("/jobs/class-a-driver")).toBe("/en/jobs/class-a-driver");
    expect(on("/es")).toBeNull();
    expect(on("/es/careers")).toBeNull();
  });

  it("answers any other address with its own not-found page and a 404", () => {
    const at = (path: string, site = fixtureSite()) => handle(request(`https://jobs.quarrylane.test${path}`), deps(site));
    for (const path of ["/nope", "/en/careers", "/escalate", "/jobs", "/jobs/nope", "/page-not-found", "/careers/x"]) {
      expect(at(path).status, path).toBe(404);
      expect(rewrittenTo(at(path)), path).toBe("/en/page-not-found");
    }
    expect(rewrittenTo(at("/es/nope"))).toBe("/es/page-not-found");
    const english = fixtureSite();
    english.i18n.es = false;
    expect(at("/es/careers", english).status).toBe(404);
    const hidden = fixtureSite();
    hidden.vacancies[0]!.public = false;
    expect(at("/jobs/class-a-driver", hidden).status).toBe(404);
    expect(at("/careers").status).toBe(200);
  });

  it("serves a position only once its copy is approved, and in the preview draft view", () => {
    const job = (site: ReturnType<typeof fixtureSite>, env: Deps["env"] = {}, url = "https://jobs.quarrylane.test/jobs/class-a-driver") =>
      handle(request(url), deps(site, env)).status;
    expect(job(fixtureSite())).toBe(404);
    expect(job(stamp(fixtureSite(), "vacancies.class-a-driver"))).toBe(200);
    const stale = stamp(fixtureSite(), "vacancies.class-a-driver");
    stale.vacancies[0]!.city = "Elsewhere";
    expect(job(stale)).toBe(404);
    const draft = { ENGINE_PREVIEW_SITE: "zztest", ENGINE_SHOW_UNAPPROVED: "1" };
    expect(job(fixtureSite(), draft, "http://localhost:3000/jobs/class-a-driver")).toBe(200);
    expect(job(fixtureSite(), { ENGINE_PREVIEW_SITE: "zztest" }, "http://localhost:3000/jobs/class-a-driver")).toBe(404);
  });

  it("leaves assets and generated files where they are", () => {
    for (const path of ["/shared/css/glass.css", "/templates/trucking-company-v1.css", "/_next/static/a.js", "/theme.css", "/favicon.svg", "/robots.txt", "/sitemap.xml"]) {
      expect(rewrittenTo(handle(request(`https://jobs.quarrylane.test${path}`), deps())), path).toBeNull();
    }
  });

  it("replaces anything the client sent in engine, nonce and CSP headers", () => {
    const response = handle(
      request("https://jobs.quarrylane.test/careers", {
        "x-engine-site": "other",
        "x-engine-indexable": "1",
        "x-engine-draft": "1",
        "x-engine-extra": "1",
        "x-nonce": "attacker",
        "content-security-policy": "script-src 'unsafe-inline'",
      }),
      deps(),
    );
    expect(forwarded(response, "x-engine-site")).toBe("zztest");
    expect(forwarded(response, "x-engine-indexable")).toBe("0");
    expect(forwarded(response, "x-engine-draft")).toBe("0");
    expect(forwarded(response, "x-engine-extra")).toBeNull();
    expect(forwarded(response, "x-nonce")).not.toBe("attacker");
    expect(forwarded(response, "content-security-policy")).toBe(response.headers.get("content-security-policy"));
  });

  it("ignores X-Forwarded-Host", () => {
    const response = handle(request("https://nobody.test/", { "x-forwarded-host": "jobs.quarrylane.test" }), deps());
    expect(response.status).toBe(404);
  });

  it("sends a strict CSP with a fresh nonce, and no site key header", () => {
    const one = handle(request("https://jobs.quarrylane.test/"), deps());
    const two = handle(request("https://jobs.quarrylane.test/"), deps());
    const csp = one.headers.get("content-security-policy")!;
    for (const rule of [
      "default-src 'self'", "img-src 'self' data:", "font-src 'self'", "style-src 'self'", "connect-src 'self'",
      "frame-ancestors 'none'", "base-uri 'self'", "form-action 'self'", "object-src 'none'",
    ]) expect(csp).toContain(rule);
    expect(csp).toMatch(/script-src 'self' 'nonce-[A-Za-z0-9+/=]{20,}'/);
    expect(csp).not.toContain("unsafe-");
    expect(two.headers.get("content-security-policy")).not.toBe(csp);
    expect(one.headers.get("referrer-policy")).toBe("strict-origin-when-cross-origin");
    expect(one.headers.get("x-content-type-options")).toBe("nosniff");
    const visible = [...one.headers].filter(([name]) => !name.startsWith("x-middleware-"));
    expect(visible.map(([n, v]) => `${n}:${v}`).join("\n")).not.toMatch(/zztest/i);
  });

  it("is indexable only on a canonical host with the flag on", () => {
    const robots = (site: ReturnType<typeof fixtureSite>, url: string, env = {}) =>
      handle(request(url), deps(site, env)).headers.get("x-robots-tag");
    expect(robots(clearedSite(), "https://jobs.quarrylane.test/")).toBeNull();
    expect(robots(fixtureSite(), "https://jobs.quarrylane.test/")).toBe("noindex, nofollow");
    expect(robots(clearedSite(), "http://localhost:3000/", { ENGINE_PREVIEW_SITE: "zztest" })).toBe("noindex, nofollow");
  });
});
