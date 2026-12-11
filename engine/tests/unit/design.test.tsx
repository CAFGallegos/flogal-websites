// SITE-ENGINE-1e design pass: presentation only. Each check here is markup a phone visitor relies on,
// and none of it adds a word: the apply jump reuses the existing "Apply" label.
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { toPublicSite } from "@/sites/public";
import { PageView, type Route } from "@/templates/trucking-company-v1/PageView";
import { approveAll, fixtureSite, stampLegal } from "../fixtures/site";

const none = { values: {}, landingPath: null };
const render = (route: Route, locale: "en" | "es" = "en", site = fixtureSite()) =>
  renderToStaticMarkup(<PageView site={toPublicSite(site)} route={route} locale={locale} attribution={none} renderedAt={1} />);

describe("apply jump", () => {
  it.each([
    [{ page: "careers" } as Route, "en", "Apply"],
    [{ page: "careers" } as Route, "es", "Aplicar"],
    [{ page: "job", slug: "class-a-driver" } as Route, "en", "Apply"],
  ] as const)("%o %s: a primary button to the form sits above it, with the existing label", (route, locale, label) => {
    const html = render(route, locale, approveAll(fixtureSite()));
    const jump = html.indexOf(`<a class="button apply-jump glass-lite glass-ctl glass-primary" href="#apply">${label}</a>`);
    expect(jump).toBeGreaterThan(-1);
    expect(jump).toBeLessThan(html.indexOf('id="apply"'));
  });

  it("is not on pages without the form", () => {
    for (const page of ["home", "contact", "privacy", "sms-terms", "not-found"] as const) {
      expect(render({ page })).not.toContain("apply-jump");
    }
  });
});

describe("small states", () => {
  it("no open positions: the line, and no empty list after it", () => {
    const site = fixtureSite();
    site.vacancies = [];
    const html = render({ page: "careers" }, "en", site);
    expect(html).toContain("No open positions right now.");
    expect(html).not.toContain("cards--positions");
  });

  it("a notice ends with a way home, in the 404 page's existing words", () => {
    expect(render({ page: "privacy" })).toContain('<p class="back doc-back"><a href="/"><span aria-hidden="true">←</span> Go to the home page</a></p>');
    expect(render({ page: "sms-terms" }, "es")).toContain('<a href="/es"><span aria-hidden="true">←</span> Ir al inicio</a>');
  });
});

describe("gaps in unapproved copy", () => {
  it("read as a quiet placeholder where a whole block is a gap, with the same text", () => {
    const home = render({ page: "home" });
    expect(home).toContain('<h1 class="hero-title"><span class="gap">[LEGAL PENDING]</span></h1>');
    expect(home).toContain('<h3 class="svc-title"><span class="gap">[LEGAL PENDING]</span></h3>');
    const careers = render({ page: "careers" }, "es");
    expect(careers).toContain('<h3 class="card-title"><span class="gap">[LEGAL PENDING]</span></h3>');
    expect(careers).toContain('<strong><span class="gap">[LEGAL PENDING]</span>:</strong>');
  });

  it("leave approved copy and Legal's own lines as they were", () => {
    const home = render({ page: "home" }, "en", approveAll(fixtureSite()));
    expect(home).toContain('<h1 class="hero-title">Drive with [Employer]</h1>');
    expect(render({ page: "careers" })).toContain('<span class="consent-lead">[LEGAL PENDING]</span>');
  });
});

describe("legal notices", () => {
  const site = stampLegal(approveAll(fixtureSite()));

  it("give every numbered section an anchor, from Legal's own numbering", () => {
    const privacy = render({ page: "privacy" }, "en", site);
    expect(privacy).toContain('<span class="doc-anchor" id="s-1"></span><h2>1. Who we are</h2>');
    expect(privacy).toContain('<span class="doc-anchor" id="s-3"></span><h2>3. Contact</h2>');
    const sms = render({ page: "sms-terms" }, "es", site);
    expect(sms).toContain('<span class="doc-anchor" id="s-2"></span><p><strong>2. Para ayuda.</strong>');
  });
});
