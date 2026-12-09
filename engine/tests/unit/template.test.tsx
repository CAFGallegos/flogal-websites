import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { accentInks, contrast, themeCss } from "@/lib/theme";
import { readAttribution, withAttribution } from "@/lib/attribution";
import { toPublicSite } from "@/sites/public";
import { jobPosting } from "@/templates/trucking-company-v1/job-posting";
import { PageView, type Route } from "@/templates/trucking-company-v1/PageView";
import { approveAll, clearedSite, fixtureSite, restamp } from "../fixtures/site";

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
const render = (site = fixtureSite(), route: Route = { page: "home" }, locale: "en" | "es" = "en", attribution = none) =>
  renderToStaticMarkup(
    <PageView site={toPublicSite(site)} route={route} locale={locale} attribution={attribution} renderedAt={1} />,
  );

describe("every route, both languages", () => {
  it.each(routes.flatMap((route) => (["en", "es"] as const).map((locale) => [route.page, locale, route] as const)))(
    "%s %s: no name with the flag off, a way home, a language switch, no inline style, no em dash",
    (_page, locale, route) => {
      const html = render(fixtureSite(), route, locale);
      expect(html.toLowerCase()).not.toContain("quarry");
      expect(html.toLowerCase()).not.toContain("zztest");
      expect(html).toContain(locale === "es" ? 'class="nav-brand" href="/es"' : 'class="nav-brand" href="/"');
      expect(html).toContain(`hrefLang="${locale === "es" ? "en" : "es"}"`);
      expect(html).not.toContain(" style=");
      expect(html).not.toContain(String.fromCharCode(0x2014));
      expect(html.match(/<h1[ >]/g)).toHaveLength(1);
    },
  );

  it("names the employer once the flag is on", () => {
    expect(render(clearedSite())).toContain("Quarry Lane Test Haulers LLC");
  });
});

describe("contact details follow the identity flag", () => {
  const withContact = (make: typeof fixtureSite) => {
    const site = make();
    site.contact = { phone: "+1 (555) 010-0199", email: "jobs@quarrylane.example.test", address: "100 Test Road, Testville TX", hours: { en: "Mon to Fri", es: "Lun a vie" } };
    site.home.lede = { en: "Call {phone} or write {email}", es: "Llama al {phone} o escribe a {email}" };
    return approveAll(site); // approved copy, so only the identity flag decides what shows
  };
  const pages: Route[] = [{ page: "home" }, { page: "careers" }, { page: "contact" }, { page: "job", slug: "class-a-driver" }];
  const SECRETS = ["555", "quarrylane", "100 Test Road", "Testville TX", "Mon to Fri", "Lun a vie", "tel:", "mailto:"];

  it("shows none of them with the flag off, only the generic line", () => {
    for (const locale of ["en", "es"] as const) {
      for (const route of pages) {
        const html = render(withContact(fixtureSite), route, locale);
        for (const secret of SECRETS) expect(html, `${route.page} ${locale} ${secret}`).not.toContain(secret);
      }
    }
    expect(render(withContact(fixtureSite), { page: "contact" }, "en")).toContain("Contact details are published when this site opens.");
    expect(render(withContact(fixtureSite), { page: "careers" }, "es")).toContain("Los datos de contacto se publican cuando abra este sitio.");
    expect(render(withContact(fixtureSite), { page: "home" }, "en")).toContain("Call [Phone] or write [Email]");
    expect(JSON.stringify(toPublicSite(withContact(fixtureSite))).toLowerCase()).not.toMatch(/555|quarrylane|test road/);
  });

  it("shows them once the flag is on", () => {
    const html = render(withContact(clearedSite), { page: "contact" });
    for (const shown of ["tel:+15550100199", "mailto:jobs@quarrylane.example.test", "100 Test Road, Testville TX", "Mon to Fri"]) {
      expect(html).toContain(shown);
    }
    expect(render(withContact(clearedSite), { page: "home" })).toContain("Call +1 (555) 010-0199 or write jobs@quarrylane.example.test");
  });
});

describe("pay wording", () => {
  const job: Route = { page: "job", slug: "class-a-driver" };
  const withPay = (version: string | null) => {
    const site = fixtureSite();
    site.vacancies[0]!.payText = { en: "[PENDING: Guaranteed $2,500 weekly]", es: "$2,500 por semana" };
    site.vacancies[0]!.payTextVersion = version;
    return approveAll(site);
  };

  it("never reaches a page without an approved version, whatever the config says", () => {
    for (const locale of ["en", "es"] as const) {
      const html = render(withPay(null), job, locale);
      expect(html).not.toContain("2,500");
      expect(html).toContain("[LEGAL PENDING]");
    }
    expect(JSON.stringify(toPublicSite(withPay(null)))).not.toContain("2,500");
  });

  it("shows the configured text once a version approves it", () => {
    expect(render(withPay("pay-1"), job, "es")).toContain("$2,500 por semana");
  });
});

describe("apply form", () => {
  const html = render(fixtureSite(), { page: "careers" });

  it("has every field and hidden key, and no site key", () => {
    for (const name of [
      "first_name", "last_name", "mobile", "email", "city", "cdl_a", "years_class_a", "dump_experience",
      "earliest_start", "how_heard", "sms_consent", "website", "rendered_at", "utm_source", "utm_medium",
      "utm_campaign", "utm_content", "utm_term", "fbclid", "gclid", "ref", "landing_path", "purpose", "form_version",
    ]) expect(html, name).toContain(`name="${name}"`);
    expect(html).not.toMatch(/name="site(_key)?"/);
  });

  it("cannot send anything while intake is off", () => {
    expect(html).toContain('method="post"');
    expect(html).not.toMatch(/<form[^>]* action=/);
    expect(html).not.toContain('type="submit"');
    expect(html).not.toContain("<button type=\"submit\"");
  });

  it("leaves consent unchecked and marks its wording as pending", () => {
    const consent = /<input[^>]*name="sms_consent"[^>]*>/.exec(html)![0];
    expect(consent).not.toContain("checked");
    expect(html).toContain("[LEGAL PENDING]");
  });

  it("carries attribution into hidden fields and internal links", () => {
    const attribution = readAttribution({ utm_source: "indeed", gclid: ["g1", "g2"], other: "no" }, "/careers");
    const page = render(fixtureSite(), { page: "careers" }, "en", attribution as typeof none);
    expect(page).toContain('name="utm_source" value="indeed"');
    expect(page).toContain('name="landing_path" value="/careers"');
    expect(page).toContain('href="/contact?utm_source=indeed&amp;gclid=g1&amp;lp=%2Fcareers"');
  });
});

describe("attribution", () => {
  it("keeps only known keys, caps length, strips control characters", () => {
    const read = readAttribution({ ref: `a\u0000b${"x".repeat(500)}`, junk: "1" }, "/");
    expect(read.values.ref).toHaveLength(200);
    expect(read.values.ref!.startsWith("ab")).toBe(true);
    expect(Object.keys(read.values)).toEqual(["ref"]);
  });

  it("keeps the first landing path and refuses one that is not a local path", () => {
    expect(readAttribution({ ref: "a", lp: "/es/careers" }, "/contact").landingPath).toBe("/es/careers");
    for (const bad of ["//evil.test", "https://evil.test", "/a b"]) {
      expect(readAttribution({ ref: "a", lp: bad }, "/contact").landingPath).toBe("/contact");
    }
  });

  it("adds nothing to links when there is nothing to carry", () => {
    expect(withAttribution("/careers", readAttribution({}, "/"))).toBe("/careers");
    expect(withAttribution("/careers#apply", readAttribution({ ref: "a" }, "/"))).toBe("/careers?ref=a&lp=%2F#apply");
  });
});

describe("JobPosting", () => {
  const complete = () => {
    const site = clearedSite();
    return toPublicSite(site);
  };
  const today = new Date("2026-12-08T12:00:00Z");

  it("exists only for a cleared, indexable, complete and current vacancy", () => {
    const site = complete();
    const data = jobPosting(site, site.vacancies[0]!, "en", true, today)!;
    expect(data.hiringOrganization).toEqual({ "@type": "Organization", name: "Quarry Lane Test Haulers LLC" });
    expect(data.jobLocation.address.addressCountry).toBe("US");
    expect(data.directApply).toBe(false);
    expect(data).not.toHaveProperty("baseSalary");

    expect(jobPosting(site, site.vacancies[0]!, "en", false, today)).toBeNull();
    const off = toPublicSite(fixtureSite());
    expect(jobPosting(off, off.vacancies[0]!, "en", true, today)).toBeNull();
    expect(jobPosting(site, { ...site.vacancies[0]!, city: "[PENDING: John]" }, "en", true, today)).toBeNull();
    expect(jobPosting(site, { ...site.vacancies[0]!, validThrough: "2026-12-01" }, "en", true, today)).toBeNull();
    expect(jobPosting(site, { ...site.vacancies[0]!, descriptionEn: "[PENDING: John]" }, "en", true, today)).toBeNull();
  });

  it("cannot close its own script tag", () => {
    const site = clearedSite();
    site.vacancies[0]!.descriptionEn = "</script><script>alert(1)</script>";
    restamp(site);
    const html = renderToStaticMarkup(
      <PageView site={toPublicSite(site)} route={{ page: "job", slug: "class-a-driver" }} locale="en" attribution={none} renderedAt={1} indexable today={today} />,
    );
    expect(html).toContain("application/ld+json");
    expect(html).not.toContain("</script><script>alert(1)");
  });
});

describe("hero photo", () => {
  const withPhoto = () => {
    const site = fixtureSite();
    site.home.heroPhoto = {
      src: "/shared/photos/test.jpg",
      sources: [{ src: "/shared/photos/test-640.webp", width: 640 }],
      width: 1536,
      height: 1024,
      caption: { en: "A credit line", es: "Un crédito" },
      note: { en: "Image note: edited.", es: "Nota: editada." },
    };
    return approveAll(site);
  };

  it("shows the photo with its credit and edit note, over blurred glass", () => {
    const html = render(withPhoto());
    for (const piece of ["hero-photo-layer", "A credit line", "Image note: edited.", "test-640.webp 640w", "glass glass--photo"]) {
      expect(html).toContain(piece);
    }
  });

  it("with no approved photo shows no image and uses flat glass", () => {
    const html = render(fixtureSite());
    expect(html).not.toContain("hero-photo-layer");
    expect(html).not.toContain("<picture");
    expect(html).not.toContain("glass--photo");
    expect(html).toContain("glass-lite");
  });
});

describe("accent theme", () => {
  it("derives inks that hold 4.5:1 on the light and dark grounds", () => {
    for (const accent of ["#0A72CF", "#EFA01A", "#068A44", "#FFFFFF", "#000000", "#FF00FF"]) {
      const { light, dark } = accentInks(accent);
      expect(contrast(light, "#EEF2F6"), accent).toBeGreaterThanOrEqual(4.5);
      expect(contrast(dark, "#0B1D2D"), accent).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("keeps the light ink readable on a hovered card, tinted 18% with the accent", () => {
    for (const accent of ["#0A72CF", "#EFA01A", "#068A44", "#FFFFFF", "#000000", "#FF00FF"]) {
      // 18% of the accent over white: 82% of the way from the accent to white.
      const tinted = "#" + [1, 3, 5]
        .map((i) => Math.round(parseInt(accent.slice(i, i + 2), 16) * 0.18 + 255 * 0.82).toString(16).padStart(2, "0"))
        .join("");
      expect(contrast(accentInks(accent).light, tinted), accent).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("keeps the dark ink readable on a hovered tile, tinted 18% with the accent", () => {
    for (const accent of ["#0A72CF", "#EFA01A", "#068A44", "#FFFFFF", "#000000", "#FF00FF"]) {
      // 18% of the accent over the dark ground #0B1D2D.
      const tinted = "#" + [1, 3, 5]
        .map((i) => Math.round(parseInt(accent.slice(i, i + 2), 16) * 0.18 + parseInt("#0B1D2D".slice(i, i + 2), 16) * 0.82).toString(16).padStart(2, "0"))
        .join("");
      expect(contrast(accentInks(accent).dark, tinted), accent).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("writes one accent override and nothing the config could inject", () => {
    expect(themeCss("#0A72CF")).toContain("--accent:#0A72CF");
    expect(() => themeCss("#000;}x{")).toThrow();
  });
});
