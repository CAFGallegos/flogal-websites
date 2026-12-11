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
      legalRef: null,
      legalName: "Quarry Lane Test Haulers LLC",
      usdot: "",
      showUsdot: false,
      // Real-looking values on purpose: they must never show while the flag is off.
      tokens: {
        "[EFFECTIVE_DATE]": { kind: "date", value: "2026-12-15", placeholder: "[EFFECTIVE DATE]" },
        "[QL MAILING ADDRESS]": { kind: "text", value: "1 Test Way, Testville TX", placeholder: "[MAILING ADDRESS]" },
        "[QL PHONE]": { kind: "phone", value: "+1 (555) 010-0177", placeholder: "[PHONE]" },
        "[QL HIRING EMAIL]": { kind: "email", value: "hiring@quarrylane.example.test", placeholder: "[HIRING EMAIL]" },
        "[SENDING NUMBER]": { kind: "phone", value: "+1 (555) 010-0188", placeholder: "[SENDING NUMBER]" },
      },
    },
    legalCopy: {
      "JOB-SMS-01": {
        version: "v1",
        en: "Text me. Quarry Lane Test Haulers LLC may text me. See the Test Text Terms and the Test Privacy Notice.",
        es: "Envíenme mensajes. Quarry Lane Test Haulers LLC puede escribirme. Consulte los Términos de Prueba y el Aviso de Prueba.",
        links: [
          { en: "Test Text Terms", es: "Términos de Prueba", to: "sms-terms" },
          { en: "Test Privacy Notice", es: "Aviso de Prueba", to: "privacy" },
        ],
      },
      "JOB-AFF-01": {
        version: "v1",
        en: "Quarry Lane Test Haulers LLC is the employer. Technology by Example Tech.",
        es: "Quarry Lane Test Haulers LLC es el empleador. Tecnología de Example Tech.",
        links: [],
      },
      "JOB-EEO-01": { version: "v1", en: "Quarry Lane Test Haulers LLC test equal line.", es: "Línea de igualdad de prueba.", links: [] },
      "JOB-ENG-01": { version: "v1", en: "Test English rule line.", es: "Línea de prueba sobre el inglés.", links: [] },
      "JOB-FRM-01": { version: "v1", en: "Test first contact line.", es: "Línea de prueba de primer contacto.", links: [] },
      "JOB-PRV-01": {
        version: "v1",
        en: 'TEST PRIVACY NOTICE\nQuarry Lane Test Haulers LLC · Version 1.0 · Effective [EFFECTIVE_DATE]\n\n1. Who we are\nQuarry Lane Test Haulers LLC ("Quarry Lane", "we") tests.\n\n2. What we collect\n- One thing.\n- Another thing.\nNothing else.\n\n3. Contact\nQuarry Lane, [QL MAILING ADDRESS]. [QL HIRING EMAIL]. [QL PHONE].',
        es: 'AVISO DE PRUEBA\nQuarry Lane Test Haulers LLC · Versión 1.0 · Vigente desde [EFFECTIVE_DATE]\n\n1. Quiénes somos\nQuarry Lane Test Haulers LLC ("Quarry Lane", "nosotros") prueba.\n\n2. Qué recopilamos\n- Una cosa.\n- Otra cosa.\nNada más.\n\n3. Contacto\nQuarry Lane, [QL MAILING ADDRESS]. [QL HIRING EMAIL]. [QL PHONE].',
        links: [],
      },
      "JOB-SMS-T1": {
        version: "v1",
        en: "TEST TEXT TERMS\nQuarry Lane texts · Version 1.0 · Effective [EFFECTIVE_DATE]\n\n1. Who sends them. Quarry Lane, from [SENDING NUMBER].\n2. For help. Call [QL PHONE].\n3. Privacy. See the Test Privacy Notice.",
        es: "TÉRMINOS DE PRUEBA\nMensajes de Quarry Lane · Versión 1.0 · Vigentes desde [EFFECTIVE_DATE]\n\n1. Quién los envía. Quarry Lane, desde el [SENDING NUMBER].\n2. Para ayuda. Llame al [QL PHONE].\n3. Privacidad. Consulte el Aviso de Prueba.",
        links: [{ en: "Test Privacy Notice", es: "Aviso de Prueba", to: "privacy" }],
      },
      "JOB-PAY-01": {
        version: "v1",
        en: "Pay: $[RATE] per load at Quarry Lane.\nNot a promise.",
        es: "Pago: $[RATE] por carga en Quarry Lane.\nNo es una promesa.",
        links: [],
      },
    },
    messaging: {
      "JOB-SMS-02": {
        version: "v1",
        firstText: t("Quarry Lane: thanks, [FIRST NAME].", "Quarry Lane: gracias, [FIRST NAME]."),
        help: t("Quarry Lane help. Call [QL PHONE].", "Ayuda de Quarry Lane. Llame al [QL PHONE]."),
        stop: t("Quarry Lane: no more texts.", "Quarry Lane: no más mensajes."),
      },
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

/**
 * A second fictional company on the same template (SITE-ENGINE-1e): its own name, key, id and accent, and every
 * presentation key set away from its default. Never a real employer; the flag is off.
 */
export function reuseSite(): SiteConfig {
  const json = JSON.stringify(fixtureSite())
    .replaceAll("Quarry Lane Test Haulers LLC", "Cedar Flats Test Freight LLC")
    .replaceAll("Quarry Lane", "Cedar Flats")
    .replaceAll("quarrylane", "cedarflats")
    .replaceAll("[QL ", "[CF ")
    .replaceAll("QL-1", "CF-1");
  const site = JSON.parse(json) as SiteConfig;
  site.siteKey = "zzreuse";
  site.companyId = "66666666-7777-4888-9999-000000000000";
  site.brand = { logoPath: null, accent: "#068A44", displayName: "Cedar Flats" };
  site.layout = { homeSections: ["steps", "offer"], hero: "center", density: "compact" };
  return site;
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
  site.legal.legalRef = "TEST-LEGAL-1";
  return approveAll(site);
}

/** Legal's blocks signed, as the session stamps them; the rest of the copy left as it is. */
export function stampLegal(site: SiteConfig): SiteConfig {
  for (const id of ["JOB-SMS-01", "JOB-AFF-01", "JOB-EEO-01", "JOB-ENG-01", "JOB-FRM-01", "JOB-PRV-01", "JOB-SMS-T1"]) stamp(site, id);
  return site;
}
