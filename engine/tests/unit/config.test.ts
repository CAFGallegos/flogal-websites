// This file also runs in `prebuild`: an invalid site config fails the build.
import { describe, expect, it } from "vitest";
import { validateDomains, validateSite } from "@/sites/schema";
import { domainSource, siteSources } from "@sites/registry";
import { clearedSite, fixtureSite, restamp, stamp } from "../fixtures/site";

type Mutable = Record<string, unknown>;
const errorsFor = (change: (site: ReturnType<typeof fixtureSite>) => void, base = fixtureSite) => {
  const site = base();
  change(site);
  // A stamp follows the text a test just edited: these tests are about other rules.
  // (A test that breaks the config's shape has nothing to restamp.)
  try {
    restamp(site);
  } catch {
    /* shape errors are what the test is looking for */
  }
  return validateSite(site).join("\n");
};

describe("committed configs", () => {
  it("every registered site is valid and registered under its own key", () => {
    for (const [key, source] of Object.entries(siteSources)) {
      expect(validateSite(source), key).toEqual([]);
      expect((source as { siteKey: string }).siteKey).toBe(key);
    }
  });

  it("the domain map is valid", () => {
    expect(validateDomains(domainSource, siteSources)).toEqual([]);
  });

  it("no committed site is publicly cleared or accepts applications", () => {
    for (const source of Object.values(siteSources)) {
      const site = source as unknown as ReturnType<typeof fixtureSite>;
      expect(site.legal.publicIdentityCleared).toBe(false);
      expect(site.intake.enabled).toBe(false);
      expect(site.intake.siteToken).toBeNull();
    }
  });
});

describe("the schema is an allowlist", () => {
  it("accepts the fixtures", () => {
    expect(validateSite(fixtureSite())).toEqual([]);
    expect(validateSite(clearedSite())).toEqual([]);
  });

  it("rejects an unknown key at the top, nested and inside an array", () => {
    expect(errorsFor((s) => ((s as unknown as Mutable).extra = 1))).toMatch(/extra/);
    expect(errorsFor((s) => ((s.legal as unknown as Mutable).dotNumber = "1"))).toMatch(/legal\.dotNumber/);
    expect(errorsFor((s) => ((s.legalCopy as unknown as Mutable)["JOB-XYZ-01"] = s.legalCopy["JOB-EEO-01"]))).toMatch(/legalCopy\.JOB-XYZ-01: unknown key/);
    expect(errorsFor((s) => delete (s.legalCopy as unknown as Mutable)["JOB-PAY-01"])).toMatch(/legalCopy\.JOB-PAY-01: missing/);
    expect(errorsFor((s) => ((s.vacancies[0] as unknown as Mutable).salary = 1))).toMatch(/vacancies\[0\]\.salary/);
  });

  it("rejects a missing key and a wrong type", () => {
    expect(errorsFor((s) => delete (s as unknown as Mutable).contact)).toMatch(/contact/);
    expect(errorsFor((s) => ((s.legal as unknown as Mutable).publicIdentityCleared = "true"))).toMatch(/publicIdentityCleared/);
  });

  it("rejects a non-object", () => {
    expect(validateSite(null)).not.toEqual([]);
    expect(validateSite([])).not.toEqual([]);
  });
});

describe("rules", () => {
  it("never holds an intake token or an enabled intake in Part 1", () => {
    expect(errorsFor((s) => ((s.intake as unknown as Mutable).siteToken = "abc"))).toMatch(/siteToken/);
    expect(errorsFor((s) => (s.intake.enabled = true))).toMatch(/intake\.enabled/);
  });

  it("flag on needs who cleared it, on what, a real name and a real host", () => {
    expect(errorsFor((s) => (s.legal.clearedBy = null), clearedSite)).toMatch(/clearedBy/);
    expect(errorsFor((s) => (s.legal.clearedRef = " "), clearedSite)).toMatch(/clearedRef/);
    expect(errorsFor((s) => (s.legal.legalName = "[LEGAL PENDING]"), clearedSite)).toMatch(/legalName/);
    expect(errorsFor((s) => (s.seo.canonicalHost = "[LEGAL PENDING]"), clearedSite)).toMatch(/canonicalHost/);
  });

  it("rendered copy never contains the site key or the legal name", () => {
    expect(errorsFor((s) => (s.home.lede = { en: "We are ZZTest", es: "x" }))).toMatch(/site key/);
    expect(errorsFor((s) => (s.vacancies[0]!.identifier = "zztest-1"))).toMatch(/site key/);
    expect(errorsFor((s) => (s.careers.intro = { en: "x", es: "quarry lane test haulers llc" }))).toMatch(/legal name/);
  });

  it("rendered copy never contains the trade name or a near form of either name", () => {
    for (const bad of [
      "Drive for Quarry Lane",
      "Drive for QUARRY-LANE trucks",
      "Quarry  Lane Test Haulers is hiring",
      "Quarry Lane Test Haulers, L.L.C.",
      "See quarrylane.example.test",
    ]) {
      expect(errorsFor((s) => (s.home.lede = { en: bad, es: "x" })), bad).toMatch(/home\.lede\.en: contains the (trade|legal) name/);
    }
    // The legal name counts even when the trade name differs from it.
    expect(
      errorsFor((s) => {
        s.brand.displayName = "QL Hauling";
        s.careers.intro = { en: "x", es: "Quarry Lane Test Haulers" };
      }),
    ).toMatch(/legal name/);
    expect(errorsFor((s) => (s.contact.email = "jobs@quarrylane.example.test"))).toMatch(/contact\.email/);
    // (Was legal.privacyUrl, removed in SITE-ENGINE-1c.) A token placeholder always shows, so it may not name the company.
    expect(errorsFor((s) => (s.legal.tokens["[QL PHONE]"]!.placeholder = "[QUARRY LANE PHONE]"))).toMatch(/placeholder: contains the trade name/);
    // Ordinary words are not the name.
    expect(errorsFor((s) => (s.home.lede = { en: "A quarry job, home on your lane", es: "x" }))).toBe("");
  });

  it("no logo file is allowed yet, cleared or not (OPS: none until Legal rules on affiliation)", () => {
    for (const logo of ["/shared/logos/flogal-banner.png", "/shared/logos/quarrylane.svg", "/shared/photos/a.jpg"]) {
      expect(errorsFor((s) => (s.brand.logoPath = logo)), logo).toMatch(/brand\.logoPath: no logo files yet/);
      expect(errorsFor((s) => (s.brand.logoPath = logo), clearedSite), logo).toMatch(/brand\.logoPath: no logo files yet/);
    }
  });

  it("a cleared company may use its own domain for email and links, but copy still says {employer}", () => {
    expect(
      errorsFor((s) => {
        s.contact.email = "jobs@quarrylane.example.test";
        s.legal.tokens["[QL HIRING EMAIL]"]!.value = "jobs@quarrylane.example.test";
      }, clearedSite),
    ).toBe("");
    // A token value is held back by the identity gate, so it may name the company's own domain before the flag
    // (go file C2: the hiring mailbox is in the config now); legal.test checks it never shows while the flag is off.
    expect(errorsFor((s) => (s.legal.tokens["[QL HIRING EMAIL]"]!.value = "jobs@quarrylane.example.test"))).toBe("");
    expect(errorsFor((s) => (s.home.lede = { en: "Drive for Quarry Lane", es: "x" }), clearedSite)).toMatch(/trade name/);
  });

  it("a placeholder marker does not excuse the text around it", () => {
    const claim = "Guaranteed $2,500 weekly [PENDING: John]";
    expect(errorsFor((s) => (s.vacancies[0]!.payText = { en: claim, es: "[PENDING: John]" }))).toMatch(/payText/);
    expect(errorsFor((s) => (s.vacancies[0]!.payText = { en: "[LEGAL PENDING]", es: claim }))).toMatch(/payText/);
    expect(errorsFor((s) => (s.vacancies[0]!.payText = { en: "[PENDING: a] $900 [PENDING: b]", es: "[PENDING: John]" }))).toMatch(/payText/);
    expect(errorsFor((s) => (s.vacancies[0]!.datePosted = "soon [PENDING: John]"))).toMatch(/datePosted/);
    expect(
      errorsFor((s) => {
        s.legal.legalName = "Quarry Lane Test Haulers LLC [PENDING: John]";
        s.brand.displayName = "[LEGAL PENDING]";
        s.home.lede = { en: "Drive for Quarry Lane Test Haulers", es: "x" };
      }),
    ).toMatch(/legal name/);
  });

  it("a claim typed inside the marker is not a placeholder for pay", () => {
    for (const bad of ["[PENDING: Guaranteed $2,500 weekly]", "[PENDING: top weekly pay]", "[PENDING: $900]", "[LEGAL PENDING $900]"]) {
      expect(errorsFor((s) => (s.vacancies[0]!.payText = { en: bad, es: "[PENDING: John]" })), bad).toMatch(/payText/);
      expect(errorsFor((s) => (s.vacancies[0]!.payText = { en: "[LEGAL PENDING]", es: bad })), bad).toMatch(/payText/);
    }
  });

  describe("pay wording outside an approved pay line (until Legal rules on pay)", () => {
    const banned = [
      "Earn $1,500", "1500 per week", "Up to 30 per hour", "$25/hr", "55 cpm", "Paid per mile", "Home once a week",
      "Weekly settlements", "Hourly work", "$0.60 /mile", "Pagamos por hora", "Pago por semana", "Pago semanal", "Cobra a la semana",
      "Pago por milla",
      // Round 3: currency words and codes, and other rate constructions.
      "Earn 1500 USD", "Earn 25 dollars an hour", "Earn 60 cents a mile", "Pago de 30 dólares la hora", "Earn fifteen bucks",
      "Paid by the mile", "Paid by the load", "Earn 75k", "Pays 1500", "\uFF04" + "25", "€25", "Gana 800 pesos", "Pago por carga",
      "60 centavos la milla", "Pagamos cada semana", "Paid every week", "Paid each week", "Per trip", "Pago por viaje",
      "25 an hour", "Earn 1,500", "Earn 25.50",
    ];

    it("refuses dollar amounts and pay-rate patterns in any other copy, in both languages", () => {
      for (const bad of banned) {
        expect(errorsFor((s) => (s.home.lede = { en: bad, es: "x" })), bad).toMatch(/home\.lede\.en: pay wording/);
        expect(errorsFor((s) => (s.careers.proposition[1]!.body = { en: "x", es: bad })), bad).toMatch(/careers\.proposition\[1\]\.body\.es: pay wording/);
        expect(errorsFor((s) => (s.vacancies[0]!.descriptionEn = bad)), bad).toMatch(/descriptionEn: pay wording/);
        expect(errorsFor((s) => (s.vacancies[0]!.scheduleText = { en: bad, es: "x" })), bad).toMatch(/scheduleText\.en: pay wording/);
        expect(errorsFor((s) => (s.home.offer[0]!.title = { en: bad, es: "x" })), bad).toMatch(/offer\[0\]\.title\.en: pay wording/);
      }
    });

    it("lets the vacancy's pay line say it once a version approves it, and nowhere else", () => {
      const approve = (s: ReturnType<typeof fixtureSite>) => {
        s.vacancies[0]!.payText = { en: "$1,500 per week", es: "$1,500 por semana" };
        s.vacancies[0]!.payTextVersion = "pay-1";
        stamp(s, "vacancies.class-a-driver.payText");
      };
      expect(errorsFor(approve)).toBe("");
      // A version label alone, or a stamp alone, does not approve it.
      expect(errorsFor((s) => { s.vacancies[0]!.payText = { en: "$1,500 per week", es: "$1,500 por semana" }; s.vacancies[0]!.payTextVersion = "pay-1"; })).toMatch(/pay wording/);
      expect(errorsFor((s) => { approve(s); s.vacancies[0]!.payTextVersion = null; })).toMatch(/pay wording/);
      expect(
        errorsFor((s) => {
          approve(s);
          s.home.offer[0]!.body = { en: "$1,500 per week", es: "x" };
        }),
      ).toMatch(/offer\[0\]\.body\.en: pay wording/);
    });

    it("leaves ordinary words alone", () => {
      for (const fine of [
        "Home every weekend", "A quarry job", "Weekend work", "Miles of open road", "Pay plan", "Gross pay range", "Rango de pago bruto",
        "Class A CDL, 21 years old", "Since 1998", "53 foot trailers", "Two years of experience", "Home in 2027", "Local routes, days",
      ]) {
        expect(errorsFor((s) => (s.home.lede = { en: fine, es: "x" })), fine).toBe("");
      }
    });

    it("the template's own words never use them either", async () => {
      const { dictionary } = await import("@/i18n/dictionary");
      const { payWording } = await import("@/sites/schema");
      const all: string[] = [];
      JSON.stringify(dictionary, (_k, v) => (typeof v === "string" ? (all.push(v), v) : v));
      expect(all.filter(payWording)).toEqual([]);
    });
  });

  it("catches carrier credentials however the prefix is written", () => {
    const prefixes = ["USDOT", "US DOT", "U.S. DOT", "U.S.D.O.T.", "DOT", "D.O.T.", "MC", "M.C.", "mc"];
    const joins = ["", " ", "-", "#", " #", ": ", ".", " No. ", " no ", " number ", " número "];
    for (const prefix of prefixes) {
      for (const join of joins) {
        const bad = `${prefix}${join}1234567`;
        expect(errorsFor((s) => (s.contact.address = bad)), bad).toMatch(/credential/);
      }
    }
    for (const fine of ["Pass a DOT physical", "DOT medical card required", "McKinney, TX 75069", "100 Dot Street", "MC dispatch office", "Dotted line 4000"]) {
      expect(errorsFor((s) => (s.contact.address = fine)), fine).toBe("");
    }
  });

  it("rendered copy never carries a DOT or MC number, or an em dash", () => {
    for (const bad of ["USDOT 1234567", "US DOT #1234567", "MC-123456", "MC 123456"]) {
      expect(errorsFor((s) => (s.contact.address = bad)), bad).toMatch(/credential/);
    }
    expect(errorsFor((s) => (s.contact.address = `one ${String.fromCharCode(0x2014)} two`))).toMatch(/em dash/);
  });

  it("pay text stays a placeholder until it has an approved version", () => {
    expect(errorsFor((s) => (s.vacancies[0]!.payText = { en: "$1,500 a week", es: "$1,500 por semana" }))).toMatch(/payText/);
    expect(
      errorsFor((s) => {
        s.vacancies[0]!.payText = { en: "Approved wording", es: "Texto aprobado" };
        s.vacancies[0]!.payTextVersion = "pay-1";
        stamp(s, "vacancies.class-a-driver.payText");
      }),
    ).toBe("");
    // Wording with a version label but no stamp is still refused.
    expect(
      errorsFor((s) => {
        s.vacancies[0]!.payText = { en: "Approved wording", es: "Texto aprobado" };
        s.vacancies[0]!.payTextVersion = "pay-1";
      }),
    ).toMatch(/payText/);
  });

  it("rejects values that could break out of CSS, a link or a path", () => {
    expect(errorsFor((s) => (s.brand.accent = "red;}body{display:none"))).toMatch(/accent/);
    // (Was legal.privacyUrl.) Link targets are page ids now, and token values have a format each.
    expect(errorsFor((s) => ((s.legalCopy["JOB-SMS-01"].links[0] as unknown as Mutable).to = "javascript:alert(1)"))).toMatch(/links\[0\]\.to/);
    expect(errorsFor((s) => (s.legal.tokens["[QL HIRING EMAIL]"]!.value = "javascript:alert(1)"))).toMatch(/HIRING EMAIL\]\.value/);
    expect(errorsFor((s) => (s.legal.tokens["[QL MAILING ADDRESS]"]!.value = "<script>"))).toMatch(/MAILING ADDRESS\]\.value/);
    expect(errorsFor((s) => (s.vacancies[0]!.slug = "../x"))).toMatch(/slug/);
    expect(errorsFor((s) => (s.contact.email = "a@b.test?bcc=c@d.test"))).toMatch(/email/);
    expect(
      errorsFor((s) => {
        s.home.heroPhoto = { src: "https://evil.test/a.jpg", sources: [], width: 10, height: 10, caption: { en: "a", es: "a" }, note: null };
      }),
    ).toMatch(/heroPhoto/);
  });

  it("slugs are unique", () => {
    expect(errorsFor((s) => s.vacancies.push(structuredClone(s.vacancies[0]!)))).toMatch(/duplicate slug/);
  });
});

describe("contact details pasted into copy while the identity flag is off", () => {
  const withContact = (s: ReturnType<typeof fixtureSite>) => {
    s.contact.phone = "+1 (555) 010-0100";
    s.contact.email = "jobs@example.test";
    s.contact.address = "410 Gravel Road, Suite 2, Dallas, TX 75201";
  };
  it.each([
    "Call +1 (555) 010-0100",
    "Call 555.010.0100 today",
    "Call 555 010 0100 today",
    "Call 5550100100",
    "Call 1-555-010-0100",
    "Llame al 555-010-0100",
    "Write jobs@example.test",
    "Write JOBS@Example.TEST",
    "Write anyone@elsewhere.test",
    "Come to 410 Gravel Road",
    "Come to 410 gravel road, suite 2",
    "Ven a 410 Gravel Road, Dallas",
  ])("refuses %j in home copy, in both languages", (text) => {
    for (const language of ["en", "es"] as const) {
      const found = errorsFor((s) => {
        withContact(s);
        s.home.lede[language] = text;
      });
      expect(found, text).toMatch(/home\.lede\.\w+: contact detail in copy/);
    }
  });
  it("allows ordinary numbers, dates and the contact fields themselves", () => {
    expect(
      errorsFor((s) => {
        withContact(s);
        s.home.lede.en = "Class A CDL, 21 years old, since 1998, updated 2026-12-08, 53 foot trailers, 2 weekends";
      }),
    ).toBe("");
  });
  it("a cleared company may show its own contact details", () => {
    expect(
      errorsFor((s) => {
        withContact(s);
        s.home.lede.en = "Call +1 (555) 010-0100";
      }, clearedSite),
    ).toBe("");
  });
});

describe("domain map", () => {
  const sites = { zztest: clearedSite() };

  it("refuses any domain for a site whose identity flag is off (a host name names the company)", () => {
    for (const kind of ["canonical", "alias"] as const) {
      const map = { "jobs.quarrylane.test": { site: "zztest", kind: "canonical" }, "www.quarrylane.test": { site: "zztest", kind }, };
      expect(validateDomains(map, { zztest: fixtureSite() }).join("\n")).toMatch(/identity flag is off/);
    }
  });

  it("accepts one canonical host with aliases", () => {
    expect(
      validateDomains(
        { "jobs.quarrylane.test": { site: "zztest", kind: "canonical" }, "www.quarrylane.test": { site: "zztest", kind: "alias" } },
        sites,
      ),
    ).toEqual([]);
  });

  it.each([
    [{ "a.test": { site: "nobody", kind: "canonical" } }, /unknown site/],
    [{ "a.test": { site: "zztest", kind: "canonical" }, "b.test": { site: "zztest", kind: "canonical" } }, /two canonical/],
    [{ "a.test": { site: "zztest", kind: "alias" } }, /no canonical/],
    [{ "A.test": { site: "zztest", kind: "canonical" } }, /host/],
    [{ "a.test:80": { site: "zztest", kind: "canonical" } }, /host/],
    [{ "a.test": { site: "zztest", kind: "mirror" } }, /kind/],
    [{ "a.test": { site: "zztest", kind: "canonical", note: "x" } }, /note/],
  ])("rejects %j", (map, message) => {
    expect(validateDomains(map, sites).join("\n")).toMatch(message);
  });

  it("a cleared site's canonical host must match the map", () => {
    expect(validateDomains({ "other.test": { site: "zztest", kind: "canonical" } }, { zztest: clearedSite() }).join()).toMatch(/canonicalHost/);
  });
});
