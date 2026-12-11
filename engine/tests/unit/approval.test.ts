import { execFileSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { approvalOf, unitHash, units } from "@/sites/approval";
import { toPublicSite } from "@/sites/public";
import { validateSite, type SiteConfig } from "@/sites/schema";
import { PageView, type Route } from "@/templates/trucking-company-v1/PageView";
import { approveAll, clearedSite, fixtureSite, stamp } from "../fixtures/site";

const none = { values: {}, landingPath: null };
const routes: Route[] = [
  { page: "home" },
  { page: "careers" },
  { page: "job", slug: "class-a-driver" },
  { page: "contact" },
  { page: "privacy" },
  { page: "sms-terms" },
  { page: "not-found" },
];
const html = (site: SiteConfig, route: Route, locale: "en" | "es" = "en", draft = false) =>
  renderToStaticMarkup(
    createElement(PageView, { site: toPublicSite(site, { draft }), route, locale, attribution: none, renderedAt: 1 }),
  );
const everyPage = (site: SiteConfig, draft = false) =>
  routes.flatMap((route) => (["en", "es"] as const).map((locale) => html(site, route, locale, draft))).join("\n");

/** A site with every optional block present, so every branch of units() is exercised. */
function fullSite(): SiteConfig {
  const site = fixtureSite();
  site.home.heroPhoto = {
    src: "/shared/photos/test.jpg",
    sources: [{ src: "/shared/photos/test-640.webp", width: 640 }],
    width: 1536,
    height: 1024,
    caption: { en: "A credit", es: "Un crédito" },
    note: { en: "A note", es: "Una nota" },
  };
  site.vacancies.push({ ...structuredClone(site.vacancies[0]!), slug: "second-driver" });
  site.vacancies[0]!.requirements.push({ en: "Second", es: "Segundo" });
  return site;
}

/** Every block's text replaced by a sentinel naming its first string path, so any leak is traceable. */
function sentinelSite(base: SiteConfig = fullSite()): { site: SiteConfig; sentinels: string[] } {
  const sentinels: string[] = [];
  const set = (site: SiteConfig, path: string, value: string) => {
    const keys = path.replace(/\[(\d+)\]/g, ".$1").split(".");
    let at: Record<string, unknown> = site as unknown as Record<string, unknown>;
    for (const key of keys.slice(0, -1)) at = at[key] as Record<string, unknown>;
    at[keys.at(-1)!] = value;
  };
  const site = structuredClone(base);
  let n = 0;
  for (const { unit } of approvalOf(base).values()) {
    for (const [path, value] of unit.leaves) {
      // The version label is not text, and slug / dates drive routing and structured data checks.
      if (value === null || /\.slug$|payTextVersion$|datePosted$|validThrough$/.test(path)) continue;
      const sentinel = `CLAIM${n++}ZZ`;
      sentinels.push(sentinel);
      set(site, path, sentinel);
    }
  }
  return { site, sentinels };
}

describe("a block of copy shows only while its stamp matches its text", () => {
  // These phrasings pass every word list on purpose: the stamp is the gate, not the lists.
  const CLAIMS = ["Pay is 1500", "Sueldo de 1500", "Guaranteed top earnings, no experience needed"];

  it("these claims really do pass the word lists", () => {
    for (const claim of CLAIMS) {
      const site = fixtureSite();
      site.home.offer[0]!.body = { en: claim, es: claim };
      expect(validateSite(site), claim).toEqual([]);
    }
  });

  it("an unapproved claim never reaches the public site or any page, in either language", () => {
    for (const claim of CLAIMS) {
      const site = fixtureSite();
      site.home.lede = { en: claim, es: claim };
      site.home.offer[0]!.body = { en: claim, es: claim };
      site.careers.proposition[1]!.body = { en: claim, es: claim };
      site.careers.requirements[0]!.body = { en: claim, es: claim };
      site.careers.steps[0]!.body = { en: claim, es: claim };
      site.careers.response = { en: claim, es: claim };
      site.careers.intro = { en: claim, es: claim };
      site.vacancies[0]!.descriptionEn = claim;
      site.vacancies[0]!.descriptionEs = claim;
      site.vacancies[0]!.requirements = [{ en: claim, es: claim }];
      site.forms.apply.fallback = { en: claim, es: claim };
      expect(JSON.stringify(toPublicSite(site)), claim).not.toContain(claim);
      expect(everyPage(site), claim).not.toContain(claim);
      expect(everyPage(site)).toContain("[LEGAL PENDING]");
    }
  });

  it("an approved block renders byte for byte", () => {
    const text = { en: "Home most weekends & <b>some</b> nights. Café “quoted”.", es: "En casa casi todos los fines de semana." };
    const site = fixtureSite();
    site.home.offer[1]!.body = text;
    stamp(site, "home.offer[1]");
    const out = toPublicSite(site);
    expect(out.home.offer[1]!.body).toEqual(text);
    expect(out.home.offer[1]).not.toHaveProperty("draft");
    expect(html(site, { page: "home" })).toContain("Home most weekends &amp; &lt;b&gt;some&lt;/b&gt; nights. Café “quoted”.");
    // The block beside it, with no stamp, still reads as its label.
    expect(out.home.offer[0]!.body.en).toBe("[LEGAL PENDING]");
  });

  it("editing one character of an approved block takes it back to the label", () => {
    const site = fixtureSite();
    site.home.offer[1]!.body = { en: "Home on weekends.", es: "En casa los fines de semana." };
    stamp(site, "home.offer[1]");
    expect(toPublicSite(site).home.offer[1]!.body.en).toBe("Home on weekends.");

    for (const edit of [
      (s: SiteConfig) => (s.home.offer[1]!.body.en = "Home on weekends!"),
      (s: SiteConfig) => (s.home.offer[1]!.body.es = "En casa los fines de semana"),
      (s: SiteConfig) => (s.home.offer[1]!.title.en = "Home time "),
    ]) {
      const edited = structuredClone(site);
      edit(edited);
      const out = toPublicSite(edited);
      expect(out.home.offer[1], "placeholder").toEqual({ title: { en: "[LEGAL PENDING]", es: "[LEGAL PENDING]" }, body: { en: "[LEGAL PENDING]", es: "[LEGAL PENDING]" } });
      expect(JSON.stringify(out)).not.toContain("Home on weekends");
      // And the build refuses it until the block is stamped again.
      expect(validateSite(edited).join("\n")).toMatch(/approvals\.home\.offer\[1\]: the text changed after it was approved/);
    }
  });

  it("a stamp does not carry over to another block, another site's text, or a reordered list", () => {
    const site = fixtureSite();
    site.home.offer[0]!.body = { en: "Alpha", es: "Alfa" };
    site.home.offer[1]!.body = { en: "Beta", es: "Beta" };
    stamp(site, "home.offer[0]");
    const swapped = structuredClone(site);
    [swapped.home.offer[0], swapped.home.offer[1]] = [swapped.home.offer[1]!, swapped.home.offer[0]!];
    expect(toPublicSite(swapped).home.offer[0]!.body.en).toBe("[LEGAL PENDING]");
    expect(JSON.stringify(toPublicSite(swapped))).not.toMatch(/Alpha|Beta/);
  });

  it("the pay line needs both its version label and its stamp", () => {
    const site = fixtureSite();
    stamp(site, "vacancies.class-a-driver"); // the position itself is listed; its pay line is the question
    const vacancy = site.vacancies[0]!;
    vacancy.payText = { en: "Paid weekly, see the offer letter", es: "Pago semanal, ver la oferta" };
    const pay = () => toPublicSite(site).vacancies[0]!.payText.en;
    expect(pay()).toBe("[LEGAL PENDING]");
    vacancy.payTextVersion = "pay-1";
    expect(pay()).toBe("[LEGAL PENDING]");
    stamp(site, "vacancies.class-a-driver.payText");
    expect(pay()).toBe("Paid weekly, see the offer letter");
    vacancy.payTextVersion = null;
    expect(pay()).toBe("[LEGAL PENDING]");
    vacancy.payTextVersion = "pay-2";
    expect(pay()).toBe("[LEGAL PENDING]"); // the label is part of what was signed
  });

  it("an unapproved vacancy does not exist publicly: no listing, no link, no address", () => {
    const claim = "guaranteed-home-every-night";
    const site = fixtureSite();
    site.vacancies[0]!.slug = claim;
    expect(validateSite(site)).toEqual([]);
    expect(toPublicSite(site).vacancies).toEqual([]);
    // (A job route cannot occur: the middleware answers 404 for it, as middleware.test checks.)
    for (const route of routes.filter((r) => r.page !== "job")) {
      for (const locale of ["en", "es"] as const) {
        const page = html(site, route, locale);
        expect(page, `${route.page} ${locale}`).not.toContain(claim);
        expect(page, `${route.page} ${locale}`).not.toMatch(/\/jobs\//);
      }
    }
    expect(html(site, { page: "careers" })).toContain("No open positions right now");
    // Approved, it is listed with its link; edited again, it is gone.
    stamp(site, `vacancies.${claim}`);
    expect(html(site, { page: "careers" })).toContain(`/jobs/${claim}`);
    site.vacancies[0]!.city = "Elsewhere";
    expect(html(site, { page: "careers" })).not.toContain(claim);
  });
});

describe("a stamp is bound to its block, its position and its site", () => {
  const stale = (site: SiteConfig) => validateSite(site).join("\n");

  it("copying an approved block's text and stamp into another block approves nothing", () => {
    const site = fixtureSite();
    site.home.lede = { en: "Same words", es: "Mismas palabras" };
    stamp(site, "home.lede");
    expect(validateSite(site)).toEqual([]);

    const copied = structuredClone(site);
    copied.careers.response = { ...copied.home.lede };
    copied.approvals["careers.response"] = { ...copied.approvals["home.lede"]! };
    expect(stale(copied)).toMatch(/approvals\.careers\.response: the text changed after it was approved/);
    expect(JSON.stringify(toPublicSite(copied).careers.response)).not.toContain("Same words");
  });

  it("a pay stamp does not move to another vacancy with the same wording", () => {
    const site = fixtureSite();
    site.vacancies.push({ ...structuredClone(site.vacancies[0]!), slug: "second-driver" });
    for (const v of site.vacancies) {
      v.payText = { en: "See the offer letter", es: "Ver la carta de oferta" };
      v.payTextVersion = "pay-1";
    }
    stamp(site, "vacancies.class-a-driver");
    stamp(site, "vacancies.second-driver");
    stamp(site, "vacancies.class-a-driver.payText");
    // The first is signed; the second has the same words and version but no stamp of its own.
    expect(validateSite(site).join("\n")).toMatch(/vacancies\[1\]\.payText: needs an approved payTextVersion and a matching stamp/);
    expect(toPublicSite(site).vacancies.map((v) => v.payText.en)).toEqual(["See the offer letter", "[LEGAL PENDING]"]);

    site.approvals["vacancies.second-driver.payText"] = { ...site.approvals["vacancies.class-a-driver.payText"]! };
    expect(stale(site)).toMatch(/approvals\.vacancies\.second-driver\.payText: the text changed after it was approved/);
    expect(toPublicSite(site).vacancies.map((v) => v.payText.en)).toEqual(["See the offer letter", "[LEGAL PENDING]"]);
  });

  it("stamps made for one site approve nothing on another", () => {
    const site = approveAll(fixtureSite());
    expect(validateSite(site)).toEqual([]);
    const other = structuredClone(site);
    other.siteKey = "othertest";
    expect(stale(other)).toMatch(/the text changed after it was approved/);
    expect(JSON.stringify(toPublicSite(other))).not.toContain("Maneja con");
    expect(toPublicSite(other).home.title.en).toBe("[LEGAL PENDING]");
  });

  it("an approved block moved to another position is not approved there", () => {
    const site = fixtureSite();
    site.home.offer[0]!.body = { en: "Alpha", es: "Alfa" };
    stamp(site, "home.offer[0]");
    const moved = structuredClone(site);
    moved.home.offer.unshift(moved.home.offer.pop()!);
    moved.home.offer[1] = structuredClone(site.home.offer[0]!);
    expect(JSON.stringify(toPublicSite(moved))).not.toContain("Alpha");
  });
});

describe("the how-did-you-hear list is copy too", () => {
  const CLAIM = "Guaranteed home every night and full benefits";
  const optionsOf = (site: SiteConfig, locale: "en" | "es" = "en", draft = false) =>
    toPublicSite(site, { draft }).apply.howHeard.map((o) => o.label[locale]);

  it("config labels reach the form only once approved; until then the template's own labels stand in", () => {
    const site = fixtureSite();
    site.forms.apply.howHeard = [
      { value: "indeed", label: { en: CLAIM, es: CLAIM } },
      { value: "other", label: { en: CLAIM, es: CLAIM } },
      { value: "guaranteed_pay", label: { en: CLAIM, es: CLAIM } },
    ];
    expect(validateSite(site)).toEqual([]);
    expect(optionsOf(site)).toEqual(["Indeed", "Other"]); // an unknown value is dropped, a known one reads as the template says
    expect(optionsOf(site, "es")).toEqual(["Indeed", "Otro"]);
    expect(everyPage(site)).not.toContain(CLAIM);
    expect(JSON.stringify(toPublicSite(site))).not.toContain("guaranteed_pay");

    stamp(site, "forms.apply.howHeard");
    expect(optionsOf(site)).toEqual([CLAIM, CLAIM, CLAIM]);
    site.forms.apply.howHeard[0]!.label.en = CLAIM + "!";
    expect(optionsOf(site)).not.toContain(CLAIM + "!");
  });

  it("in the draft view the config labels show, with a band", () => {
    const site = fixtureSite();
    site.forms.apply.howHeard = [{ value: "indeed", label: { en: CLAIM, es: CLAIM } }];
    expect(optionsOf(site, "en", true)).toEqual([CLAIM]);
    expect(html(site, { page: "careers" }, "en", true)).toContain("DRAFT: not approved");
    expect(toPublicSite(site, { draft: true }).apply.howHeardDraft).toBe(true);
    expect(toPublicSite(site).apply.howHeardDraft).toBeUndefined();
  });
});

describe("the identity gate holds with approved copy and in draft mode", () => {
  it("approved copy does not name the company or show contact details while the flag is off", () => {
    const site = approveAll(fixtureSite());
    site.contact.phone = "+1 (555) 010-0199";
    approveAll(site);
    const text = JSON.stringify(toPublicSite(site)) + everyPage(site);
    expect(text).not.toMatch(/quarry|555|zztest/i);
    expect(text).toContain("[Employer]");
  });

  it("draft mode shows unapproved copy but still not the name, the contact details or the SEO text", () => {
    const site = fixtureSite();
    site.contact.hours = { en: "Mon to Fri", es: "Lun a vie" };
    const text = JSON.stringify(toPublicSite(site, { draft: true })) + everyPage(site, true);
    expect(text).not.toMatch(/quarry|555|zztest|Mon to Fri|jobs@example|Driving jobs|affiliation line/i);
    expect(toPublicSite(site, { draft: true }).contact).toBeNull();
    expect(toPublicSite(site, { draft: true }).employer).toBe("[Employer]");
  });
});

describe("the preview draft view", () => {
  it("shows unapproved copy with a band, in both languages, and never marks approved copy", () => {
    const site = fixtureSite();
    site.home.offer[0]!.body = { en: "Unsigned wording", es: "Texto sin firmar" };
    site.home.offer[1]!.body = { en: "Signed wording", es: "Texto firmado" };
    stamp(site, "home.offer[1]");

    const en = html(site, { page: "home" }, "en", true);
    expect(en).toContain("Unsigned wording");
    expect(en).toContain("DRAFT: not approved");
    expect(html(site, { page: "home" }, "es", true)).toContain("BORRADOR: no aprobado");
    const out = toPublicSite(site, { draft: true });
    expect(out.home.offer[0]).toMatchObject({ draft: true });
    expect(out.home.offer[1]).not.toHaveProperty("draft");

    // Only the one signed block has no band: every other unapproved block is marked.
    const approvedOnly = approveAll(fixtureSite());
    expect(html(approvedOnly, { page: "home" }, "en", true)).not.toContain("DRAFT");
  });

  it("marks every kind of unapproved block on the pages that carry it", () => {
    const site = fullSite();
    site.contact.hours = { en: "Hours", es: "Horas" };
    site.legal.publicIdentityCleared = false;
    for (const route of routes.filter((r) => ["home", "careers", "job", "contact"].includes(r.page))) {
      expect(html(site, route, "en", true), route.page).toContain("DRAFT: not approved");
    }
    // Pay line band on the job page.
    expect(html(site, { page: "job", slug: "class-a-driver" }, "en", true)).toContain("Pay: DRAFT: not approved");
  });

  it("a page without the draft option has no band and no draft mark anywhere", () => {
    const site = fullSite();
    expect(everyPage(site)).not.toMatch(/DRAFT|BORRADOR|draft-band/);
    expect(JSON.stringify(toPublicSite(site))).not.toContain('"draft"');
  });
});

describe("the validator", () => {
  it("accepts a fully stamped cleared site, and refuses the flag with any block unstamped", () => {
    expect(validateSite(clearedSite())).toEqual([]);
    const site = clearedSite();
    delete site.approvals["home.offer[2]"];
    expect(validateSite(site).join("\n")).toMatch(/home\.offer\[2\]: not approved/);
    const empty = clearedSite();
    empty.approvals = {};
    expect(validateSite(empty).length).toBeGreaterThan(10);
  });

  it("with the flag off an unstamped site is fine: unstamped copy just stays hidden", () => {
    expect(validateSite(fixtureSite())).toEqual([]);
  });

  it("refuses a stamp whose hash does not match, a stamp for no block, and a malformed stamp", () => {
    const site = fixtureSite();
    site.approvals["home.lede"] = { sha256: "0".repeat(64), by: "A", ref: "B", at: "2026-12-08" };
    expect(validateSite(site).join("\n")).toMatch(/approvals\.home\.lede: the text changed after it was approved/);

    const unknown = fixtureSite();
    unknown.approvals["home.nothing"] = { sha256: "0".repeat(64), by: "A", ref: "B", at: "2026-12-08" };
    expect(validateSite(unknown).join("\n")).toMatch(/approvals\.home\.nothing: no such block of copy/);

    for (const bad of [
      { sha256: "ABC", by: "A", ref: "B", at: "2026-12-08" },
      { sha256: "0".repeat(64), by: "", ref: "B", at: "2026-12-08" },
      { sha256: "0".repeat(64), by: "A", ref: "B", at: "yesterday" },
      { sha256: "0".repeat(64), by: "A", ref: "B", at: "2026-12-08", extra: 1 },
    ]) {
      const broken = fixtureSite();
      (broken.approvals as Record<string, unknown>)["home.lede"] = bad;
      expect(validateSite(broken), JSON.stringify(bad)).not.toEqual([]);
    }
  });

  it("an approved block may say what the word lists would refuse; an unapproved one may not", () => {
    const site = fixtureSite();
    site.home.offer[0]!.body = { en: "Earn $1,500 per week", es: "Gana $1,500 por semana" };
    expect(validateSite(site).join("\n")).toMatch(/offer\[0\]\.body\.en: pay wording/);
    stamp(site, "home.offer[0]");
    expect(validateSite(site)).toEqual([]);
  });

  it("a stamp does not excuse the name, the site key, a credential or a contact detail", () => {
    for (const bad of ["Quarry Lane hires", "zztest", "USDOT 1234567", "Call 555-010-0100 now", "write jobs@x.test"]) {
      const site = fixtureSite();
      site.home.offer[0]!.body = { en: bad, es: bad };
      stamp(site, "home.offer[0]");
      expect(validateSite(site), bad).not.toEqual([]);
    }
  });
});

describe("nothing in a config reaches a page except through a block or the structural list", () => {
  /** Strings that are not copy: addresses, ids, option values, and the form's own option labels. */
  const STRUCTURAL = [
    /^siteKey$/, /^companyId$/, /^template$/,
    /^brand\.(accent|displayName)$/,
    /^legal\.(legalName|clearedBy|clearedRef|legalRef|usdot)$/,
    /^legal\.tokens\.\[[A-Z0-9_ ]+\]\.(kind|value|placeholder)$/, // values gated by the identity flag; placeholders name nothing
    /^legalCopy\.JOB-[A-Z0-9-]+\.links\[\d+\]\.(en|es|to)$/, // phrases of stamped text, and a page id
    /^legalCopy\.JOB-PAY-01\.(version|en|es)$/, // Legal's pay form: stored, never shown (a test below)
    /^messaging\./, // stored for MSG-1, never shown (a test below)
    /^contact\.(phone|email|address)$/, // gated by the identity flag, not by approval
    /^nav\[\d+\]$/,
    /^home\.heroPhoto\.(src|sources\[\d+\]\.src)$/,
    /^forms\.apply\.(fields\[\d+\]|formVersion)$/,
    /^intake\.endpoint$/,
    /^seo\.canonicalHost$/,
    /^i18n\.default$/,
    /^approvals\./,
  ];

  const leaves = (value: unknown, path: string, out: string[]) => {
    if (typeof value === "string") out.push(path);
    else if (Array.isArray(value)) value.forEach((v, i) => leaves(v, `${path}[${i}]`, out));
    else if (typeof value === "object" && value !== null) for (const [k, v] of Object.entries(value)) leaves(v, path ? `${path}.${k}` : k, out);
  };

  it("every string in the config is in a block of copy or on the structural list, so a new field fails here until classified", () => {
    const site = fullSite();
    const inBlocks = new Set(units(site).flatMap((u) => u.leaves.map(([p]) => p)));
    const all: string[] = [];
    leaves(site, "", all);
    const unclassified = all.filter((p) => !inBlocks.has(p) && !STRUCTURAL.some((re) => re.test(p)));
    expect(unclassified).toEqual([]);
    // And a block never claims a path that is not in the config.
    for (const p of inBlocks) expect(all.includes(p) || p.endsWith("payTextVersion"), p).toBe(true);
  });

  it("with every block of copy replaced by a sentinel and nothing approved, no sentinel reaches the public site or a page", () => {
    const { site, sentinels } = sentinelSite();
    expect(sentinels.length).toBeGreaterThan(80);
    const shown = JSON.stringify(toPublicSite(site)) + everyPage(site);
    const leaked = sentinels.filter((s) => shown.includes(s));
    expect(leaked).toEqual([]);
  });

  it("the same holds with the flag on and nothing approved", () => {
    const { site } = sentinelSite();
    site.legal.publicIdentityCleared = true;
    site.legal.clearedBy = "Test Counsel";
    site.legal.clearedRef = "TEST-1";
    site.legal.legalRef = "TEST-LEGAL-1";
    const shown = JSON.stringify(toPublicSite(site)) + everyPage(site);
    expect(shown).not.toMatch(/CLAIM\d+ZZ/);
  });

  it("the test can see a leak: with everything approved the sentinels do appear", () => {
    const { site, sentinels } = sentinelSite();
    // Cleared, with a pay version, so every block has somewhere to show.
    site.legal.publicIdentityCleared = true;
    site.legal.clearedBy = "Test Counsel";
    site.legal.clearedRef = "TEST-1";
    site.legal.legalRef = "TEST-LEGAL-1";
    for (const v of site.vacancies) v.payTextVersion = "pay-1";
    approveAll(site);
    const shown = JSON.stringify(toPublicSite(site));
    expect(sentinels.filter((s) => !shown.includes(s))).toEqual([]);
  });

  it("in draft mode the sentinels appear, each on a block with a band", () => {
    const { site } = sentinelSite();
    const out = toPublicSite(site, { draft: true });
    expect(out.home.lede).toMatchObject({ draft: true });
    expect(out.careers.proposition.every((b) => b.draft === true)).toBe(true);
    expect(out.vacancies.every((v) => v.draft === true && v.payDraft === true)).toBe(true);
  });
});

describe("npm run stamp", () => {
  const STAMP = join(import.meta.dirname, "../../tools/stamp.mjs");
  const run = (file: string, ...args: string[]) =>
    execFileSync(process.execPath, [STAMP, "--file", file, ...args], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
  const write = (site: SiteConfig) => {
    const file = join(mkdtempSync(join(tmpdir(), "stamp-")), "site.json");
    writeFileSync(file, JSON.stringify(site));
    return file;
  };

  it("prints a stamp the validator accepts, and one for exactly this text", () => {
    const site = fixtureSite();
    site.home.offer[1]!.body = { en: "Home on weekends.", es: "En casa los fines de semana." };
    const printed = JSON.parse(run(write(site), "home.offer[1]", "--by", "J. Counsel", "--ref", "LEGAL-2026-12", "--at", "2026-12-09"));
    expect(printed).toEqual({
      sha256: unitHash(approvalOf(site).get("home.offer[1]")!.unit),
      by: "J. Counsel",
      ref: "LEGAL-2026-12",
      at: "2026-12-09",
    });
    site.approvals["home.offer[1]"] = printed;
    expect(validateSite(site)).toEqual([]);
    expect(toPublicSite(site).home.offer[1]!.body.en).toBe("Home on weekends.");
  });

  it("stamps the pay line and a vacancy by slug", () => {
    const site = fixtureSite();
    for (const id of ["vacancies.class-a-driver", "vacancies.class-a-driver.payText"]) {
      const printed = JSON.parse(run(write(site), id, "--by", "A", "--ref", "B"));
      expect(printed.sha256).toBe(unitHash(approvalOf(site).get(id)!.unit));
    }
  });

  it("refuses a block that does not exist, and a missing --by or --ref, and prints nothing", () => {
    const file = write(fixtureSite());
    for (const args of [["home.nothing", "--by", "A", "--ref", "B"], ["home.lede", "--ref", "B"], ["home.lede", "--by", "A"], []]) {
      expect(() => run(file, ...args), args.join(" ")).toThrow();
    }
  });

  it("lists every block with its standing", () => {
    const site = fixtureSite();
    stamp(site, "home.lede");
    site.home.title.en = "Changed after stamping";
    stamp(site, "home.title");
    site.home.title.en = "Changed again";
    const out = run(write(site), "--list");
    expect(out).toMatch(/home\.lede\s+approved/);
    expect(out).toMatch(/home\.title\s+stale/);
    expect(out).toMatch(/home\.eyebrow\s+missing/);
  });
});
