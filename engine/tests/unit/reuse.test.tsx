// SITE-ENGINE-1e: a second company on the same template, through config keys only. Both fictional sites must pass
// the same gates (validator, name mask, approval) on every route in both languages, and the second must look different
// (accent, section order, one section off, centered hero, compact density) with no per-site code.
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { themeCss } from "@/lib/theme";
import { toPublicSite } from "@/sites/public";
import { LAYOUT_DEFAULTS, validateSite, type SiteConfig } from "@/sites/schema";
import { PageView, type Route } from "@/templates/trucking-company-v1/PageView";
import { approveAll, fixtureSite, reuseSite, stampLegal } from "../fixtures/site";

const routes: Route[] = [
  { page: "home" },
  { page: "careers" },
  { page: "job", slug: "class-a-driver" },
  { page: "contact" },
  { page: "privacy" },
  { page: "sms-terms" },
  { page: "not-found" },
];
const none = { values: {}, landingPath: null };
const render = (site: SiteConfig, route: Route, locale: "en" | "es" = "en", draft = false) =>
  renderToStaticMarkup(
    <PageView site={toPublicSite(site, { draft })} route={route} locale={locale} attribution={none} renderedAt={1} />,
  );
const sites = [
  ["first", fixtureSite, ["quarry", "zztest"]],
  ["second", reuseSite, ["cedar", "zzreuse", "66666666"]],
] as const;

describe("both fixture sites", () => {
  it.each(sites)("%s passes the validator", (_name, make) => {
    expect(validateSite(make())).toEqual([]);
    expect(validateSite(stampLegal(approveAll(make())))).toEqual([]);
  });

  for (const [name, make, secrets] of sites) {
    for (const draft of [false, true]) {
      it.each(routes.flatMap((route) => (["en", "es"] as const).map((locale) => [route.page, locale, route] as const)))(
        `${name}${draft ? " (draft view)" : ""}: %s %s shows no name, key or id with the flag off`,
        (_page, locale, route) => {
          const html = render(make(), route, locale, draft).toLowerCase();
          for (const secret of secrets) expect(html).not.toContain(secret);
          expect(html).toContain("[employer]");
        },
      );
    }
  }

  it("the approval gate holds for the second site: unstamped copy reads [LEGAL PENDING], stamped copy shows", () => {
    expect(render(reuseSite(), { page: "careers" })).toContain("[LEGAL PENDING]");
    expect(render(reuseSite(), { page: "careers" })).not.toContain("<strong>Talk:</strong>");
    expect(render(approveAll(reuseSite()), { page: "careers" })).toContain("<strong>Talk:</strong>");
  });
});

describe("the second site looks like itself", () => {
  const first = render(fixtureSite(), { page: "home" });
  const second = render(reuseSite(), { page: "home" });
  const order = (html: string) =>
    [...html.matchAll(/class="(proof-band|svc-section|growth)[ "]/g)].map((m) => m[1]);

  it("keeps today's order and markup when a site leaves `layout` out", () => {
    expect(order(first)).toEqual(["proof-band", "svc-section", "growth"]);
    expect(first).toContain('<section class="hero hero--flat">');
    expect(first).toContain('<main id="main">');
    expect(toPublicSite(fixtureSite()).layout).toEqual(LAYOUT_DEFAULTS);
  });

  it("follows its section order, with the proof strip off", () => {
    expect(order(second)).toEqual(["growth", "svc-section"]);
    expect(second).not.toContain("proof-card");
  });

  it("centres its hero and tightens its spacing", () => {
    expect(second).toContain('<section class="hero hero--flat hero--center">');
    expect(second).toContain('<main id="main" class="density-compact">');
  });

  it("puts a proof strip that is not first in its own band", () => {
    const site = reuseSite();
    site.layout = { homeSections: ["offer", "proof"] };
    const html = render(site, { page: "home" });
    expect(order(html)).toEqual(["svc-section", "proof-band"]);
    expect(html).toContain('<section class="proof-band proof-band--alone">');
  });

  it("gets its own accent", () => {
    expect(themeCss(toPublicSite(reuseSite()).accent)).toContain("--accent:#068A44");
    expect(themeCss(toPublicSite(fixtureSite()).accent)).toContain("--accent:#0A72CF");
  });
});

describe("layout keys in the validator", () => {
  const withLayout = (layout: unknown) => ({ ...reuseSite(), layout }) as unknown;

  it("accepts any subset, and no layout at all", () => {
    expect(validateSite(withLayout({}))).toEqual([]);
    expect(validateSite(withLayout({ homeSections: [] }))).toEqual([]);
    expect(validateSite(fixtureSite())).toEqual([]);
  });

  it("refuses unknown sections, repeats, unknown values and unknown keys", () => {
    expect(validateSite(withLayout({ homeSections: ["hero"] })).join()).toContain("layout.homeSections[0]");
    expect(validateSite(withLayout({ homeSections: ["offer", "offer"] })).join()).toContain("twice");
    expect(validateSite(withLayout({ hero: "right" })).join()).toContain("layout.hero");
    expect(validateSite(withLayout({ density: "tight" })).join()).toContain("layout.density");
    expect(validateSite(withLayout({ employer: "Cedar Flats" })).join()).toContain("layout.employer: unknown key");
  });

  it("never carries anything but the three keys into a page", () => {
    const site = reuseSite() as SiteConfig & { layout: Record<string, unknown> };
    site.layout.extra = "Cedar Flats";
    expect(JSON.stringify(toPublicSite(site).layout).toLowerCase()).not.toContain("cedar");
  });
});
