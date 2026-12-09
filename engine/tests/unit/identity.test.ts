import { describe, expect, it } from "vitest";
import { employerName } from "@/sites/employer";
import { toPublicSite } from "@/sites/public";
import { approveAll, clearedSite, fixtureSite } from "../fixtures/site";

const NAME = "Quarry Lane Test Haulers LLC";

describe("employerName", () => {
  it("is a placeholder unless flag, clearedBy and clearedRef are all present", () => {
    expect(employerName(fixtureSite())).toBe("[Employer]");
    expect(employerName(clearedSite())).toBe(NAME);
    for (const change of [
      (s: ReturnType<typeof clearedSite>) => (s.legal.publicIdentityCleared = false),
      (s: ReturnType<typeof clearedSite>) => (s.legal.clearedBy = null),
      (s: ReturnType<typeof clearedSite>) => (s.legal.clearedBy = "  "),
      (s: ReturnType<typeof clearedSite>) => (s.legal.clearedRef = null),
      (s: ReturnType<typeof clearedSite>) => ((s.legal.publicIdentityCleared as unknown) = "true"),
      (s: ReturnType<typeof clearedSite>) => (s.legal.legalName = "[LEGAL PENDING]"),
    ]) {
      const site = clearedSite();
      change(site);
      expect(employerName(site)).toBe("[Employer]");
    }
  });
});

describe("public projection with the flag off", () => {
  const site = fixtureSite();
  site.brand.logoPath = "/shared/logos/quarry.png";
  site.contact = { phone: "+1 (555) 010-0199", email: "jobs@example.test", address: "100 Test Road", hours: { en: "Mon to Fri", es: "Lun a vie" } };
  const shown = JSON.stringify(toPublicSite(site)).toLowerCase();

  it("carries no name, trade name, id, site key, logo, affiliation, host, contact detail or custom SEO text", () => {
    for (const secret of ["quarry", "zztest", site.companyId, "affiliation line", "driving jobs", "open positions.", "test counsel", "555", "jobs@example.test", "100 test road", "mon to fri"]) {
      expect(shown, secret).not.toContain(secret.toLowerCase());
    }
  });

  it("fills {employer} with the placeholder", () => {
    const approved = approveAll(structuredClone(site));
    expect(toPublicSite(approved).home.title.en).toBe("Drive with [Employer]");
    expect(toPublicSite(approved).vacancies[0]!.descriptionEs).toBe("Maneja para [Employer].");
  });

  it("drops vacancies that are not public", () => {
    const hidden = fixtureSite();
    hidden.vacancies[0]!.public = false;
    expect(toPublicSite(hidden).vacancies).toEqual([]);
  });
});

describe("public projection with the flag on", () => {
  const shown = toPublicSite(clearedSite());

  it("names the employer and keeps the SEO text and host", () => {
    expect(shown.employer).toBe(NAME);
    expect(shown.home.title.en).toBe(`Drive with ${NAME}`);
    expect(shown.canonicalHost).toBe("jobs.quarrylane.test");
    expect(shown.seo.title.en).toBe("Driving jobs");
  });

  it("still never carries the company id or the clearance paper", () => {
    const text = JSON.stringify(shown);
    expect(text).not.toContain("11111111-2222");
    expect(text).not.toContain("Test Counsel");
    expect(text).not.toContain("TEST-1");
  });
});
