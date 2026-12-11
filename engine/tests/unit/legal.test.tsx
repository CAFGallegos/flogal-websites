// SITE-ENGINE-1c: Legal's blocks, word for word and stamped, the two notice pages, the name mask while
// the identity flag is off, the tokens, the consent fields, USDOT, the three references, and the register.
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import committed from "../../sites/rrtl.json";
import { dictionary } from "@/i18n/dictionary";
import { approvalOf, LEGAL_BLOCKS, unitHash } from "@/sites/approval";
import { HOW_HEARD_DEFAULTS, toPublicSite } from "@/sites/public";
import { validateSite, type SiteConfig } from "@/sites/schema";
import { parseDoc, serializeDoc } from "@/templates/trucking-company-v1/legal-doc";
import { PageView, type Route } from "@/templates/trucking-company-v1/PageView";
import { approveAll, fixtureSite, stamp, stampLegal } from "../fixtures/site";

const none = { values: {}, landingPath: null };
const LOCALES = ["en", "es"] as const;
const rrtl = () => structuredClone(committed) as unknown as SiteConfig;
const routesOf = (site: SiteConfig): Route[] => [
  { page: "home" },
  { page: "careers" },
  ...site.vacancies.map((v) => ({ page: "job" as const, slug: v.slug })),
  { page: "contact" },
  { page: "privacy" },
  { page: "sms-terms" },
  { page: "not-found" },
];
const html = (site: SiteConfig, route: Route, locale: "en" | "es" = "en", draft = false) =>
  renderToStaticMarkup(
    <PageView site={toPublicSite(site, { draft })} route={route} locale={locale} attribution={none} renderedAt={1} />,
  );
const everyPage = (site: SiteConfig, draft = false) =>
  routesOf(site).flatMap((route) => LOCALES.map((locale) => ({ route, locale, page: html(site, route, locale, draft) })));
const footerOf = (page: string) => /<footer[\s\S]*<\/footer>/.exec(page)![0];
const textOf = (fragment: string) =>
  fragment
    .replace(/<\/(?:h1|h2|p|li)>/g, " ")
    .replace(/<[^>]+>/g, "")
    .replace(/&quot;/g, '"')
    .replace(/&#x27;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");
const squash = (s: string) => s.replace(/\s+/g, " ").trim();

/** The committed site with the flag on and every block signed, as on domain day (values are test values). */
function clearedRrtl(): SiteConfig {
  const site = rrtl();
  site.legal.publicIdentityCleared = true;
  site.legal.clearedBy = "John Pletcher, Manager, RRTL LLC";
  site.legal.clearedRef = "RRTL-WEB-01 signed test copy";
  site.legal.legalRef = "Legal test reference";
  const values: Record<string, string> = {
    "[EFFECTIVE_DATE]": "2027-01-15",
    "[RRTL MAILING ADDRESS]": "1 Test Way, Testville OK",
    "[RRTL PHONE]": "+1 (555) 010-0100",
    "[SENDING NUMBER]": "+1 (555) 010-0111",
  };
  for (const [token, value] of Object.entries(values)) site.legal.tokens[token]!.value = value;
  return approveAll(site);
}

describe("Legal's blocks in the committed config", () => {
  it("the seven final blocks are units, stamped by 02 Legal, and their stamps match the text", () => {
    const standing = approvalOf(rrtl());
    for (const id of LEGAL_BLOCKS) {
      expect(standing.get(id)?.status, id).toBe("approved");
      expect(rrtl().approvals[id]!.by, id).toBe("02 Legal");
      expect(rrtl().approvals[id]!.ref, id).toMatch(/2026-12-10 sha256 97ff17db70539040d71e2ae4fd64c95f9ad8ce1d0142907e2ef859ae173815bd$/);
    }
    expect(validateSite(rrtl())).toEqual([]);
  });

  it("only Legal's blocks carry a stamp from this session; the template's own copy stays unstamped", () => {
    expect(Object.keys(rrtl().approvals).sort()).toEqual([...LEGAL_BLOCKS].sort());
  });

  it("JOB-PAY-01 and JOB-SMS-02 are not blocks: nothing can stamp or show them", () => {
    const ids = [...approvalOf(rrtl()).keys()];
    expect(ids.some((id) => id.includes("JOB-PAY-01") || id.includes("JOB-SMS-02") || id.startsWith("messaging"))).toBe(false);
    expect(rrtl().vacancies[0]!.payText).toEqual({ en: "[PENDING: John]", es: "[PENDING: John]" });
    expect(rrtl().vacancies[0]!.payTextVersion).toBeNull();
  });

  it("the flag is still refused: the template's copy is not stamped", () => {
    const site = rrtl();
    site.legal.publicIdentityCleared = true;
    expect(validateSite(site).join("\n")).toMatch(/home\.title: not approved/);
  });

  it("editing one character of a Legal block, or its version, takes it back to the label", () => {
    for (const edit of [
      (s: SiteConfig) => (s.legalCopy["JOB-AFF-01"].en = s.legalCopy["JOB-AFF-01"].en.replace("all", "every")),
      (s: SiteConfig) => (s.legalCopy["JOB-AFF-01"].es += " "),
      (s: SiteConfig) => (s.legalCopy["JOB-AFF-01"].version = "v2"),
    ]) {
      const site = rrtl();
      edit(site);
      expect(toPublicSite(site).legalCopy["JOB-AFF-01"].en).toBe("[LEGAL PENDING]");
      expect(validateSite(site).join("\n")).toMatch(/approvals\.JOB-AFF-01: the text changed after it was approved/);
    }
  });
});

describe("the notice pages", () => {
  it("the parser gives back the stored text exactly", () => {
    for (const site of [rrtl(), fixtureSite()]) {
      for (const id of ["JOB-PRV-01", "JOB-SMS-T1"] as const) {
        for (const l of LOCALES) expect(serializeDoc(parseDoc(site.legalCopy[id][l]))).toBe(site.legalCopy[id][l]);
      }
    }
  });

  it("headings are Legal's: the title, the version line and each numbered section", () => {
    const page = html(clearedRrtl(), { page: "privacy" });
    expect(page).toContain("<h1>APPLICANT PRIVACY NOTICE</h1>");
    expect(page).toContain("RRTL LLC · Version 1.0 · Effective Jan 15, 2027");
    for (const h of ["1. Who we are", "2. What we collect", "10. Contact"]) expect(page).toContain(`<h2>${h}</h2>`);
    expect(html(clearedRrtl(), { page: "privacy" }, "es")).toContain("RRTL LLC · Versión 1.0 · Vigente desde 15 ene 2027");
    const sms = html(clearedRrtl(), { page: "sms-terms" }, "es");
    expect(sms).toContain("<h1>TÉRMINOS DE MENSAJES DE TEXTO</h1>");
    expect(sms).toContain("<strong>1. Quién los envía.</strong>");
  });

  it("with the tags taken out, each page reads exactly the stored text with its tokens filled", () => {
    const site = clearedRrtl();
    const fill = (text: string, locale: "en" | "es") =>
      text
        .replaceAll("[EFFECTIVE_DATE]", locale === "en" ? "Jan 15, 2027" : "15 ene 2027")
        .replaceAll("[RRTL MAILING ADDRESS]", "1 Test Way, Testville OK")
        .replaceAll("[RRTL HIRING EMAIL]", "jobs@rrtltrucking.com")
        .replaceAll("[RRTL PHONE]", "+1 (555) 010-0100")
        .replaceAll("[SENDING NUMBER]", "+1 (555) 010-0111");
    for (const [route, id] of [["privacy", "JOB-PRV-01"], ["sms-terms", "JOB-SMS-T1"]] as const) {
      for (const locale of LOCALES) {
        const article = /<article class="legal-doc">[\s\S]*?<\/article>/.exec(html(site, { page: route }, locale))![0];
        const stored = fill(site.legalCopy[id][locale], locale).replace(/^- /gm, "");
        expect(squash(textOf(article)), `${route} ${locale}`).toBe(squash(stored));
      }
    }
  });

  it("the Spanish pages live under /es, the footer links point at them, and nothing links to Flogal's pages", () => {
    for (const locale of LOCALES) {
      const prefix = locale === "es" ? "/es" : "";
      for (const { page } of everyPage(rrtl()).filter((p) => p.locale === locale)) {
        const footer = footerOf(page);
        expect(footer).toContain(`href="${prefix}/privacy"`);
        expect(footer).toContain(`href="${prefix}/sms-terms"`);
        expect(page).not.toMatch(/flogalhq\.com/);
      }
    }
  });

  it("an unsigned notice reads as the label, with the page name as its title", () => {
    const site = rrtl();
    delete site.approvals["JOB-PRV-01"];
    const page = html(site, { page: "privacy" });
    expect(page).toContain("<h1>Applicant Privacy Notice</h1>");
    expect(page).toContain("[LEGAL PENDING]");
    expect(page).not.toContain("Who we are");
  });

  it("the draft view shows an unsigned notice with a band", () => {
    const site = rrtl();
    delete site.approvals["JOB-SMS-T1"];
    const page = html(site, { page: "sms-terms" }, "en", true);
    expect(page).toContain("1. Who sends them.");
    expect(page).toContain("DRAFT: not approved");
  });
});

describe("the short name: RRTL alone only where the page shows RRTL LLC", () => {
  it("flag on: every route in both languages carries RRTL LLC in its footer", () => {
    for (const { route, locale, page } of everyPage(clearedRrtl())) {
      expect(footerOf(page), `${route.page} ${locale}`).toContain(locale === "en" ? "RRTL LLC is the employer" : "RRTL LLC es el empleador");
    }
  });

  it("flag off: no route says RRTL at all, in the default view or the draft view", () => {
    for (const draft of [false, true]) {
      for (const { route, locale, page } of everyPage(rrtl(), draft)) {
        expect(page, `${route.page} ${locale} draft=${draft}`).not.toMatch(/rrtl/i);
      }
      expect(JSON.stringify(toPublicSite(rrtl(), { draft }))).not.toMatch(/rrtl/i);
    }
  });

  it("flag off: Legal's lines show with [Employer] in place of the name", () => {
    const page = html(rrtl(), { page: "home" });
    expect(page).toContain("[Employer] is the employer and makes all hiring decisions. Website and application technology by Flogal.");
    expect(html(rrtl(), { page: "privacy" })).toContain("[Employer] (&quot;[Employer]&quot;, &quot;we&quot;) is a trucking company in Oklahoma.");
  });
});

describe("the name mask covers every block that may carry the name", () => {
  const forms = ["Quarry Lane Test Haulers LLC", "Quarry Lane Test Haulers", "Quarry Lane", "QUARRY LANE", "zztest", "ZZTEST"];

  it("every Legal block, stamped or in the draft view, loses every spelling of the name while the flag is off", () => {
    for (const id of LEGAL_BLOCKS) {
      for (const form of forms) {
        const site = fixtureSite();
        site.legalCopy[id].en = `${form} one. ${site.legalCopy[id].en}`;
        site.legalCopy[id].es = `${site.legalCopy[id].es} ${form}'s dos.`;
        stampLegal(site);
        expect(validateSite(site), `${id} ${form}`).toEqual([]);
        for (const draft of [false, true]) {
          const shown = JSON.stringify(toPublicSite(site, { draft })) + everyPage(site, draft).map((p) => p.page).join("");
          expect(shown.toLowerCase(), `${id} ${form} draft=${draft}`).not.toMatch(/quarry|zztest/);
        }
      }
    }
  });

  it("a spelling the mask would miss fails the build instead", () => {
    for (const bad of ["Quarry-Lane hires", "QuarryLane Test Haulers", "Quarry_Lane hires", "Quarry.Lane"]) {
      const site = fixtureSite();
      site.legalCopy["JOB-AFF-01"].en = bad;
      expect(validateSite(site).join("\n"), bad).toMatch(/legalCopy\.JOB-AFF-01\.en: contains the (trade|legal) name/);
    }
  });

  it("other copy still has to say {employer}", () => {
    const site = fixtureSite();
    site.home.lede = { en: "Quarry Lane hires", es: "x" };
    expect(validateSite(site).join("\n")).toMatch(/home\.lede\.en: contains the trade name/);
  });
});

describe("what is stored but never shown", () => {
  it("JOB-SMS-02 and Legal's pay form never reach a page, in any view, flag on or off", () => {
    const site = fixtureSite();
    site.legalCopy["JOB-PAY-01"] = { version: "v1", en: "PAYFORMEN", es: "PAYFORMES", links: [] };
    site.messaging["JOB-SMS-02"] = {
      version: "v1",
      firstText: { en: "SMSFIRSTEN", es: "SMSFIRSTES" },
      help: { en: "SMSHELPEN", es: "SMSHELPES" },
      stop: { en: "SMSSTOPEN", es: "SMSSTOPES" },
    };
    const cleared = approveAll(Object.assign(structuredClone(site), {}));
    cleared.legal.publicIdentityCleared = true;
    cleared.legal.clearedBy = "A";
    cleared.legal.clearedRef = "B";
    cleared.legal.legalRef = "C";
    for (const [s, draft] of [[site, false], [site, true], [approveAll(structuredClone(site)), false], [cleared, false]] as const) {
      const shown = JSON.stringify(toPublicSite(s, { draft })) + everyPage(s, draft).map((p) => p.page).join("");
      expect(shown).not.toMatch(/PAYFORM|SMSFIRST|SMSHELP|SMSSTOP/);
    }
  });
});

describe("tokens", () => {
  it("show placeholders while the flag is off, whatever value is set", () => {
    const site = stampLegal(fixtureSite());
    const shown = JSON.stringify(toPublicSite(site)) + everyPage(site).map((p) => p.page).join("") + everyPage(site, true).map((p) => p.page).join("");
    for (const value of ["2026-12-15", "Dec 15, 2026", "1 Test Way", "555", "hiring@"]) expect(shown, value).not.toContain(value);
    for (const placeholder of ["[EFFECTIVE DATE]", "[MAILING ADDRESS]", "[PHONE]", "[HIRING EMAIL]", "[SENDING NUMBER]"]) {
      expect(shown, placeholder).toContain(placeholder);
    }
    expect(shown).not.toMatch(/\[QL /);
  });

  it("the committed config holds the hiring mailbox and still shows only its placeholder", () => {
    expect(rrtl().legal.tokens["[RRTL HIRING EMAIL]"]!.value).toBe("jobs@rrtltrucking.com");
    expect(rrtl().legal.tokens["[EFFECTIVE_DATE]"]!.value).toBe("");
    expect(html(rrtl(), { page: "privacy" })).toContain("write to [HIRING EMAIL] or call [PHONE]");
  });

  it("show their values once the flag is on, and an empty one is refused", () => {
    const site = clearedRrtl();
    expect(html(site, { page: "sms-terms" })).toContain("RRTL LLC, from +1 (555) 010-0111, using a technology provider.");
    expect(validateSite(site).filter((e) => /tokens/.test(e))).toEqual([]);
    site.legal.tokens["[SENDING NUMBER]"]!.value = "";
    expect(validateSite(site).join("\n")).toMatch(/legal\.tokens\.\[SENDING NUMBER\]: needs a value before the identity flag is on/);
  });

  it("a token with no entry, a bad value or a placeholder naming the company is refused", () => {
    const missing = fixtureSite();
    delete missing.legal.tokens["[QL PHONE]"];
    expect(validateSite(missing).join("\n")).toMatch(/\[QL PHONE\]/);
    for (const [token, value] of [
      ["[EFFECTIVE_DATE]", "next week"],
      ["[QL HIRING EMAIL]", "a@b.test?bcc=c@d.test"],
      ["[QL PHONE]", "call me"],
      ["[QL MAILING ADDRESS]", "1 Way {employer}"],
      ["[QL MAILING ADDRESS]", "1 Way\n2 Way"],
      ["[QL MAILING ADDRESS]", "USDOT 1234567"],
    ] as const) {
      const site = fixtureSite();
      site.legal.tokens[token]!.value = value;
      expect(validateSite(site), `${token} ${value}`).not.toEqual([]);
    }
    const named = fixtureSite();
    named.legal.tokens["[QL PHONE]"]!.placeholder = "[QUARRY LANE PHONE]";
    expect(validateSite(named).join("\n")).toMatch(/placeholder: contains the (trade|legal) name/);
  });

  it("a stamp hashes the text with its tokens in it: setting a value does not unstamp anything", () => {
    const site = rrtl();
    site.legal.tokens["[RRTL PHONE]"]!.value = "+1 (555) 010-0100";
    expect(validateSite(site)).toEqual([]);
    expect(unitHash(approvalOf(site).get("JOB-PRV-01")!.unit)).toBe(rrtl().approvals["JOB-PRV-01"]!.sha256);
  });
});

describe("links inside Legal's text", () => {
  it("the consent label links its two phrases to the two pages, in each language", () => {
    const en = html(rrtl(), { page: "careers" });
    expect(en).toContain('<a href="/sms-terms">Text Message Terms</a>');
    expect(en).toContain('<a href="/privacy">Applicant Privacy Notice</a>');
    const es = html(rrtl(), { page: "careers" }, "es");
    expect(es).toContain('<a href="/es/sms-terms">Términos de Mensajes de Texto</a>');
    expect(es).toContain('<a href="/es/privacy">Aviso de Privacidad para Solicitantes</a>');
    expect(html(rrtl(), { page: "sms-terms" })).toContain('<a href="/privacy">Applicant Privacy Notice</a>');
  });

  it("a link phrase must be in the text exactly once", () => {
    for (const phrase of ["Nowhere in the text", "e"]) {
      const site = fixtureSite();
      site.legalCopy["JOB-SMS-01"].links[0]!.en = phrase;
      expect(validateSite(site).join("\n"), phrase).toMatch(/legalCopy\.JOB-SMS-01\.links\[0\]\.en: must appear exactly once/);
    }
  });
});

describe("where each line shows", () => {
  const ENG = { en: committed.legalCopy["JOB-ENG-01"].en, es: committed.legalCopy["JOB-ENG-01"].es };
  const masked = (s: string) => s.replaceAll("RRTL LLC", "[Employer]");

  it("JOB-ENG-01: every Spanish page, the position page in both languages, and the form in both languages", () => {
    for (const draft of [false, true]) {
      for (const { route, locale, page } of everyPage(rrtl(), draft)) {
        // The position page exists only in the draft view until its copy is stamped (the middleware answers 404).
        if (route.page === "job" && !draft) continue;
        if (locale === "es") expect(page, `${route.page} es`).toContain(ENG.es);
        if (route.page === "job") expect(page, `job ${locale}`).toContain(ENG[locale]);
        if (page.includes('class="form ')) expect(/<form[\s\S]*<\/form>/.exec(page)![0], `${route.page} ${locale} form`).toContain(ENG[locale]);
      }
    }
  });

  it("JOB-EEO-01 on the careers and position pages; JOB-FRM-01 under the form; JOB-AFF-01 in every footer", () => {
    const eeo = committed.legalCopy["JOB-EEO-01"];
    const frm = committed.legalCopy["JOB-FRM-01"];
    const aff = committed.legalCopy["JOB-AFF-01"];
    for (const { route, locale, page } of everyPage(rrtl(), true)) {
      if (route.page === "careers" || route.page === "job") {
        expect(page, `${route.page} ${locale}`).toContain(masked(eeo[locale]));
        const form = /<form[\s\S]*<\/form>/.exec(page)![0];
        expect(form.indexOf(frm[locale]), `${route.page} ${locale}`).toBeGreaterThan(form.indexOf('name="sms_consent"'));
      }
      expect(footerOf(page), `${route.page} ${locale}`).toContain(masked(aff[locale]));
    }
  });
});

describe("consent capture on the form", () => {
  const form = (site: SiteConfig, locale: "en" | "es" = "en", route: Route = { page: "careers" }) =>
    /<form[\s\S]*<\/form>/.exec(html(site, route, locale))![0];

  it("carries the page address, the language and the wording id and version, and the box starts empty", () => {
    const en = form(rrtl());
    expect(en).toContain('name="page_path" value="/careers"');
    expect(en).toContain('name="locale" value="en"');
    expect(en).toContain('name="consent_wording_id" value="JOB-SMS-01"');
    expect(en).toContain('name="consent_wording_version" value="v1"');
    expect(/<input[^>]*name="sms_consent"[^>]*>/.exec(en)![0]).not.toMatch(/checked/);
    const es = form(rrtl(), "es");
    expect(es).toContain('name="page_path" value="/es/careers"');
    expect(es).toContain('name="locale" value="es"');
  });

  it("never carries an IP address: the server takes it in Part 2", () => {
    for (const locale of LOCALES) expect(form(rrtl(), locale)).not.toMatch(/name="[^"]*\bip\b[^"]*"|ip_address|remote_addr/i);
  });

  // SITE-ENGINE-1d task 1: one compact block, same words. The split is layout only.
  const label = (page: string) => /<label class="consent">[\s\S]*?<\/label>/.exec(page)![0];
  const LEAD = { en: "Text me about my application.", es: "Envíenme mensajes de texto sobre mi solicitud." };

  it("the consent label reads exactly the stored text, in both languages, flag on and flag off", () => {
    for (const locale of LOCALES) {
      const stored = committed.legalCopy["JOB-SMS-01"][locale];
      expect(squash(textOf(label(form(clearedRrtl(), locale)))), `flag on ${locale}`).toBe(stored);
      const projected = toPublicSite(rrtl(), { draft: false }).legalCopy["JOB-SMS-01"][locale];
      expect(projected).not.toMatch(/RRTL/);
      expect(squash(textOf(label(form(rrtl(), locale)))), `flag off ${locale}`).toBe(projected);
      expect(/<input[^>]*name="sms_consent"[^>]*>/.exec(label(form(clearedRrtl(), locale)))![0]).not.toMatch(/checked/);
    }
  });

  it("the first sentence is the ticked line and the rest sits under it, links inline", () => {
    for (const locale of LOCALES) {
      const page = label(form(rrtl(), locale));
      expect(page, locale).toContain(`<span class="consent-lead">${LEAD[locale]}</span>`);
      const more = /<span class="consent-more">([\s\S]*?)<\/span>/.exec(page)![1]!;
      expect(more.startsWith(LEAD[locale]), locale).toBe(false);
      expect(more, locale).toContain(locale === "en" ? ">Text Message Terms</a>" : ">Términos de Mensajes de Texto</a>");
      expect(more, locale).toContain(locale === "en" ? ">Applicant Privacy Notice</a>" : ">Aviso de Privacidad para Solicitantes</a>");
    }
  });

  it("a label with no sentence end shows whole as the ticked line", () => {
    const site = rrtl();
    delete site.approvals["JOB-SMS-01"];
    const page = label(form(site));
    expect(page).toContain('<span class="consent-lead">[LEGAL PENDING]</span>');
    expect(page).not.toContain("consent-more");
  });

  it("names no wording version when the label shown is not the signed one", () => {
    const site = rrtl();
    delete site.approvals["JOB-SMS-01"];
    expect(form(site)).toContain('name="consent_wording_version" value=""');
    expect(form(site)).toContain("[LEGAL PENDING]");
  });
});

describe("USDOT", () => {
  it("shows only with the flag on and showUsdot on", () => {
    const off = fixtureSite();
    off.legal.usdot = "1234567";
    off.legal.showUsdot = true;
    expect(validateSite(off)).toEqual([]);
    expect(html(off, { page: "home" })).not.toContain("1234567");

    const hidden = approveAll(fixtureSite());
    Object.assign(hidden.legal, { publicIdentityCleared: true, clearedBy: "A", clearedRef: "B", legalRef: "C", usdot: "1234567", showUsdot: false });
    expect(html(hidden, { page: "home" })).not.toContain("1234567");

    hidden.legal.showUsdot = true;
    expect(footerOf(html(hidden, { page: "home" }))).toContain("1234567");
    expect(footerOf(html(hidden, { page: "home" }, "es"))).toContain("1234567");
  });

  it("showUsdot needs a number, the number is digits, and copy still may not carry one", () => {
    const site = fixtureSite();
    site.legal.showUsdot = true;
    expect(validateSite(site).join("\n")).toMatch(/legal\.showUsdot/);
    const letters = fixtureSite();
    letters.legal.usdot = "USDOT 12";
    expect(validateSite(letters).join("\n")).toMatch(/legal\.usdot/);
    const copy = fixtureSite();
    copy.legalCopy["JOB-AFF-01"].en = "USDOT 1234567";
    stamp(copy, "JOB-AFF-01");
    expect(validateSite(copy).join("\n")).toMatch(/credential/);
  });
});

describe("the three references for the identity flag", () => {
  const cleared = () => {
    const site = approveAll(fixtureSite());
    Object.assign(site.legal, { publicIdentityCleared: true, clearedBy: "A", clearedRef: "B", legalRef: "C" });
    return site;
  };

  it("all three present: accepted", () => {
    expect(validateSite(cleared())).toEqual([]);
  });

  for (const field of ["clearedBy", "clearedRef", "legalRef"] as const) {
    it(`${field} missing: refused with a sentence that names it, and the name stays hidden`, () => {
      for (const empty of [null, " "]) {
        const site = cleared();
        site.legal[field] = empty;
        const errors = validateSite(site).join("\n");
        // null reaches the rule; a blank string is already refused by the shape check, which names the field too.
        expect(errors).toMatch(new RegExp(empty === null ? `legal\\.${field}: required when the identity flag is on` : `legal\\.${field}: `));
        expect(toPublicSite(site).employer).toBe("[Employer]");
      }
    });
  }
});

describe("register: the site speaks usted", () => {
  /** Tú forms that must not appear in the template's Spanish or the site's own Spanish copy. Kept short on purpose. */
  const TU_FORMS = [
    "tú", "tu", "tus", "te", "ti", "contigo", "puedes", "tienes", "vives", "quieres", "supiste", "elige", "envía", "completa",
    "llama", "llámanos", "escribe", "habla", "maneja", "empieza", "trabaja", "contáctanos", "aplica", "lee",
  ];
  const tuIn = (text: string) =>
    text
      .toLowerCase()
      .split(/[^\p{L}]+/u)
      .filter((w) => TU_FORMS.includes(w));

  const strings = (value: unknown, out: string[] = []): string[] => {
    if (typeof value === "string") out.push(value);
    else if (Array.isArray(value)) value.forEach((v) => strings(v, out));
    else if (value && typeof value === "object") Object.values(value).forEach((v) => strings(v, out));
    return out;
  };

  it("the template's Spanish strings use no tú form", () => {
    const found = strings(dictionary.es).flatMap(tuIn);
    expect(found).toEqual([]);
    expect(Object.values(HOW_HEARD_DEFAULTS).flatMap((t) => tuIn(t.es))).toEqual([]);
  });

  it("the site's own Spanish copy uses no tú form", () => {
    const site = rrtl();
    const es: string[] = [];
    const walk = (value: unknown, path: string) => {
      if (/^(legalCopy|messaging|approvals)/.test(path)) return;
      if (typeof value === "string") {
        if (/\.es$|descriptionEs$/.test(path)) es.push(value);
      } else if (Array.isArray(value)) value.forEach((v, i) => walk(v, `${path}[${i}]`));
      else if (value && typeof value === "object") for (const [k, v] of Object.entries(value)) walk(v, path ? `${path}.${k}` : k);
    };
    walk(site, "");
    expect(es.length).toBeGreaterThan(20);
    expect(es.flatMap(tuIn)).toEqual([]);
  });

  it("the list catches what it should", () => {
    expect(tuIn("Contáctanos y pregunta por tu vacante")).toEqual(["contáctanos", "tu"]);
    expect(tuIn("Contáctenos y pregunte por su vacante")).toEqual([]);
  });
});

describe("the experience line", () => {
  it("is on the position, unstamped: the draft view shows it with a band and the default view has no position", () => {
    const site = rrtl();
    expect(site.vacancies[0]!.requirements[0]).toEqual({
      en: "2 years of Class A experience required by our insurer",
      es: "2 años de experiencia en Clase A requeridos por nuestra aseguradora",
    });
    expect(site.approvals["vacancies.draft-position"]).toBeUndefined();
    expect(toPublicSite(site).vacancies).toEqual([]);
    const page = html(site, { page: "job", slug: "draft-position" }, "es", true);
    expect(page).toContain("2 años de experiencia en Clase A requeridos por nuestra aseguradora");
    expect(page).toContain("BORRADOR: no aprobado");
  });
});

describe("a pay line with a token in it", () => {
  const tokened = () => {
    const site = fixtureSite();
    site.vacancies[0]!.payText = { en: "Pay: $[RATE] per load.", es: "Pago: $[RATE] por carga." };
    site.vacancies[0]!.payTextVersion = "JOB-PAY-01 v1";
    stamp(site, "vacancies.class-a-driver");
    stamp(site, "vacancies.class-a-driver.payText");
    return site;
  };

  it("never shows outside the draft view, even stamped, and cannot be stamped", () => {
    const site = tokened();
    expect(toPublicSite(site).vacancies[0]!.payText.en).toBe("[LEGAL PENDING]");
    expect(html(site, { page: "job", slug: "class-a-driver" })).not.toContain("[RATE]");
    expect(validateSite(site).join("\n")).toMatch(/vacancies\[0\]\.payText: fill every \[TOKEN\] before the pay line is stamped/);
    const draft = toPublicSite(site, { draft: true }).vacancies[0]!;
    expect(draft.payText.en).toContain("[RATE]");
    expect(draft.payDraft).toBe(true);
  });

  it("filled in and stamped, it shows", () => {
    const site = tokened();
    site.vacancies[0]!.payText = { en: "Pay: $250 per load.", es: "Pago: $250 por carga." };
    stamp(site, "vacancies.class-a-driver.payText");
    expect(toPublicSite(site).vacancies[0]!.payText.en).toBe("Pay: $250 per load.");
    expect(validateSite(site)).toEqual([]);
  });
});
