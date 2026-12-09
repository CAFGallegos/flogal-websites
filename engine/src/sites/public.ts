// What a template is allowed to see. Built field by field, never by spreading the
// config: with the identity flag off a trade name, logo or custom SEO line would
// pass a name search, so those fields are replaced here rather than filtered.
//
// Two gates meet here. Identity: nothing names the company until the flag is on.
// Approval: a block of copy shows only while its stamp matches its text (approval.ts);
// otherwise it reads [LEGAL PENDING]. `options.draft` (preview only, decided in the
// middleware) shows unapproved copy with a `draft` mark so the template can band it.
// Draft mode never lifts the identity gate.
import { approvalOf } from "./approval";
import { employerName, isCleared } from "./employer";
import type { HeroPhoto, SiteConfig, Text, Vacancy } from "./schema";

type Mark = { draft?: true };
export type PText = Text & Mark;
export interface PBlock {
  title: Text;
  body: Text;
  draft?: true;
}
export type PVacancy = Vacancy & Mark & { payDraft?: true };

export interface PublicSite {
  employer: string;
  cleared: boolean;
  accent: string;
  logoPath: string | null;
  canonicalHost: string | null;
  legal: { privacyUrl: string; smsTermsUrl: string; affiliationLine: PText | null };
  /** null until the identity flag is on: a phone number or address names the company as surely as its name. */
  contact: (Omit<SiteConfig["contact"], "hours"> & { hours: PText }) | null;
  nav: SiteConfig["nav"];
  home: { eyebrow: PText; title: PText; lede: PText; heroPhoto: (HeroPhoto & Mark) | null; proof: PBlock[]; offer: PBlock[] };
  careers: { intro: PText; proposition: PBlock[]; requirements: PBlock[]; steps: PBlock[]; response: PText };
  vacancies: PVacancy[];
  apply: Omit<SiteConfig["forms"]["apply"], "fallback" | "nextSteps" | "consentLabel" | "howHeard"> & {
    howHeard: { value: string; label: Text }[];
    /** The labels above are unapproved config text, shown in the preview draft view only. */
    howHeardDraft?: true;
    fallback: PText;
    nextSteps: PText;
    consentLabel: PText | null;
  };
  intake: { enabled: boolean };
  seo: { title: PText; description: PText };
  i18n: SiteConfig["i18n"];
}

const DEFAULT_SEO: PublicSite["seo"] = {
  title: { en: "Careers", es: "Empleos" },
  description: { en: "Open positions and how to apply.", es: "Vacantes y cómo aplicar." },
};

const LABEL = "[LEGAL PENDING]";
const PENDING: Text = { en: LABEL, es: LABEL };
/** Pay wording with no approved version and stamp never leaves the server, whatever the config says. */
const PAY_PENDING: Text = PENDING;

/** Template-owned labels for the usual answers, used until the config's own list is approved. */
const HOW_HEARD_DEFAULTS: Record<string, Text> = {
  indeed: { en: "Indeed", es: "Indeed" },
  facebook: { en: "Facebook", es: "Facebook" },
  google: { en: "Google", es: "Google" },
  referral: { en: "A friend or coworker", es: "Un amigo o compañero" },
  saw_truck: { en: "Saw a truck", es: "Vi un camión" },
  other: { en: "Other", es: "Otro" },
};

/** Replaces {employer}, {phone} and {email} in every string of a value. */
function fill<T>(value: T, words: Record<string, string>): T {
  if (typeof value === "string") {
    return value.replace(/\{(employer|phone|email)\}/g, (_, key: string) => words[key]!) as T;
  }
  if (Array.isArray(value)) return value.map((v) => fill(v, words)) as T;
  if (typeof value === "object" && value !== null) {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, fill(v, words)])) as T;
  }
  return value;
}

export function toPublicSite(site: SiteConfig, options: { draft?: boolean } = {}): PublicSite {
  const cleared = isCleared(site);
  const draft = options.draft === true;
  const words = {
    employer: employerName(site),
    phone: cleared ? site.contact.phone : "[Phone]",
    email: cleared ? site.contact.email : "[Email]",
  };

  const standing = approvalOf(site);
  const approved = (id: string) => standing.get(id)?.status === "approved";
  /** A line of copy: as written when approved, as written and marked in draft preview, else the label. */
  const text = (id: string, real: Text): PText => (approved(id) ? real : draft ? { ...real, draft: true } : PENDING);
  const block = (id: string, real: { title: Text; body: Text }): PBlock =>
    approved(id) ? real : draft ? { ...real, draft: true } : { title: PENDING, body: PENDING };
  const blocks = (prefix: string, list: { title: Text; body: Text }[]) => list.map((b, i) => block(`${prefix}[${i}]`, b));

  const vacancy = (v: Vacancy): PVacancy => {
    const copy = `vacancies.${v.slug}`;
    const payOk = v.payTextVersion !== null && approved(`${copy}.payText`);
    const pay: Pick<PVacancy, "payText" | "payDraft"> = payOk
      ? { payText: v.payText }
      : draft
        ? { payText: v.payText, payDraft: true }
        : { payText: PAY_PENDING };
    return {
      slug: v.slug,
      public: v.public,
      payTextVersion: v.payTextVersion,
      ...pay,
      title: v.title,
      city: v.city,
      state: v.state,
      employmentType: v.employmentType,
      scheduleText: v.scheduleText,
      requirements: v.requirements,
      descriptionEn: v.descriptionEn,
      descriptionEs: v.descriptionEs,
      datePosted: v.datePosted,
      validThrough: v.validThrough,
      identifier: v.identifier,
      ...(approved(copy) ? {} : { draft: true as const }),
    };
  };
  /** A position exists publicly only once its copy is approved: its address (the slug) is copy too. */
  const listed = (v: Vacancy) => v.public && (draft || approved(`vacancies.${v.slug}`));

  const howHeard = (): Pick<PublicSite["apply"], "howHeard" | "howHeardDraft"> => {
    if (approved("forms.apply.howHeard")) return { howHeard: apply.howHeard };
    if (draft) return { howHeard: apply.howHeard, howHeardDraft: true };
    return {
      howHeard: apply.howHeard.flatMap((o) => (Object.hasOwn(HOW_HEARD_DEFAULTS, o.value) ? [{ value: o.value, label: HOW_HEARD_DEFAULTS[o.value]! }] : [])),
    };
  };

  const photo = site.home.heroPhoto;
  const apply = site.forms.apply;
  const affiliation = site.legal.affiliationLine;

  return fill<PublicSite>(
    {
      employer: words.employer,
      cleared,
      accent: site.brand.accent,
      logoPath: cleared ? site.brand.logoPath : null,
      canonicalHost: cleared ? site.seo.canonicalHost : null,
      legal: {
        privacyUrl: site.legal.privacyUrl,
        smsTermsUrl: site.legal.smsTermsUrl,
        affiliationLine: cleared && affiliation ? text("legal.affiliationLine", affiliation) : null,
      },
      contact: cleared ? { ...site.contact, hours: text("contact.hours", site.contact.hours) } : null,
      nav: site.nav,
      home: {
        eyebrow: text("home.eyebrow", site.home.eyebrow),
        title: text("home.title", site.home.title),
        lede: text("home.lede", site.home.lede),
        heroPhoto: photo && (approved("home.heroPhoto") ? photo : draft ? { ...photo, draft: true } : null),
        proof: blocks("home.proof", site.home.proof),
        offer: blocks("home.offer", site.home.offer),
      },
      careers: {
        intro: text("careers.intro", site.careers.intro),
        proposition: blocks("careers.proposition", site.careers.proposition),
        requirements: blocks("careers.requirements", site.careers.requirements),
        steps: blocks("careers.steps", site.careers.steps),
        response: text("careers.response", site.careers.response),
      },
      vacancies: site.vacancies.filter(listed).map(vacancy),
      apply: {
        fields: apply.fields,
        ...howHeard(),
        consentLabel:
          apply.consentLabel && (approved("forms.apply.consentLabel") || draft) ? text("forms.apply.consentLabel", apply.consentLabel) : null,
        consentWordingVersion: apply.consentWordingVersion,
        consentLabelVersion: apply.consentLabelVersion,
        formVersion: apply.formVersion,
        fallback: text("forms.apply.fallback", apply.fallback),
        nextSteps: text("forms.apply.nextSteps", apply.nextSteps),
      },
      intake: { enabled: site.intake.enabled },
      seo: {
        title: cleared && approved("seo.title") ? site.seo.title : DEFAULT_SEO.title,
        description: cleared && approved("seo.description") ? site.seo.description : DEFAULT_SEO.description,
      },
      i18n: site.i18n,
    },
    words,
  );
}
