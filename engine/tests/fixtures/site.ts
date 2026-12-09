// A fictional company for tests. Never a real employer.
import { approvalOf, unitHash } from "@/sites/approval";
import type { SiteConfig, Text } from "@/sites/schema";

const t = (en: string, es: string = en): Text => ({ en, es });
const block = (title: string) => ({ title: t(title), body: t("[PENDING: John]") });

export function fixtureSite(): SiteConfig {
  return {
    siteKey: "zztest",
    companyId: "11111111-2222-4333-8444-555555555555",
    template: "trucking-company-v1",
    brand: { logoPath: null, accent: "#0A72CF", displayName: "Quarry Lane" },
    legal: {
      publicIdentityCleared: false,
      clearedBy: null,
      clearedRef: null,
      legalName: "Quarry Lane Test Haulers LLC",
      privacyUrl: "https://legal.example.test/privacy",
      smsTermsUrl: "https://legal.example.test/sms-terms",
      affiliationLine: t("An affiliation line for tests"),
    },
    contact: { phone: "+1 (555) 010-0100", email: "jobs@example.test", address: "[PENDING: John]", hours: t("[PENDING: John]") },
    nav: ["home", "careers", "contact"],
    home: {
      eyebrow: t("Careers", "Empleos"),
      title: t("Drive with {employer}", "Maneja con {employer}"),
      lede: t("[PENDING: John]"),
      heroPhoto: null,
      proof: [block("One"), block("Two"), block("Three")],
      offer: [block("Pay"), block("Home time"), block("Equipment")],
    },
    careers: {
      intro: t("Work at {employer}", "Trabaja en {employer}"),
      proposition: [block("A"), block("B"), block("C"), block("D"), block("E"), block("F")],
      requirements: [block("CDL"), block("Age")],
      steps: [block("Apply"), block("Talk"), block("Start")],
      response: t("[PENDING: John]"),
    },
    vacancies: [
      {
        title: t("Class A driver", "Chofer clase A"),
        slug: "class-a-driver",
        city: "Testville",
        state: "TX",
        employmentType: "FULL_TIME",
        scheduleText: t("Days", "De día"),
        payText: t("[PENDING: John]"),
        payTextVersion: null,
        requirements: [t("CDL class A", "CDL clase A")],
        descriptionEn: "Haul for {employer}.",
        descriptionEs: "Maneja para {employer}.",
        datePosted: "2026-12-01",
        validThrough: "2027-03-01",
        identifier: "QL-1",
        public: true,
      },
    ],
    forms: {
      apply: {
        fields: [
          "first_name", "last_name", "mobile", "email", "city", "cdl_a",
          "years_class_a", "dump_experience", "earliest_start", "how_heard", "sms_consent",
        ],
        howHeard: [{ value: "indeed", label: t("Indeed") }, { value: "other", label: t("Other", "Otro") }],
        consentLabel: null,
        consentWordingVersion: null,
        consentLabelVersion: null,
        formVersion: "apply-1",
        fallback: t("Call or text [PENDING: John] at {phone} or email {email}", "Llama o manda texto a [PENDING: John] al {phone} o escribe a {email}"),
        nextSteps: t("[PENDING: John]"),
      },
    },
    intake: { enabled: false, endpoint: "https://intake.example.test/api/public/leads", siteToken: null },
    seo: { canonicalHost: "jobs.quarrylane.test", title: t("Driving jobs", "Empleos de chofer"), description: t("Open positions.", "Vacantes.") },
    i18n: { default: "en", es: true },
    approvals: {},
  };
}

/** Signs off every block as it stands now, as `npm run stamp` would after Legal signs. */
export function approveAll(site: SiteConfig): SiteConfig {
  site.approvals = {};
  for (const { unit } of approvalOf(site).values()) {
    site.approvals[unit.id] = { sha256: unitHash(unit), by: "Test Counsel", ref: "TEST-COPY-1", at: "2026-12-08" };
  }
  return site;
}

/** Signs off one block as it stands now. */
export function stamp(site: SiteConfig, id: string): SiteConfig {
  const entry = approvalOf(site).get(id);
  if (!entry) throw new Error(`no block of copy called ${id}`);
  site.approvals[id] = { sha256: unitHash(entry.unit), by: "Test Counsel", ref: "TEST-COPY-1", at: "2026-12-08" };
  return site;
}

/** Re-signs only the blocks that already carry a stamp (after a test edits their text). */
export function restamp(site: SiteConfig): SiteConfig {
  for (const { unit } of approvalOf(site).values()) {
    const stamp = site.approvals[unit.id];
    if (stamp) stamp.sha256 = unitHash(unit);
  }
  return site;
}

export function clearedSite(): SiteConfig {
  const site = fixtureSite();
  site.legal.publicIdentityCleared = true;
  site.legal.clearedBy = "Test Counsel";
  site.legal.clearedRef = "TEST-1";
  return approveAll(site);
}
