// What a template is allowed to see. Built field by field, never by spreading the
// config: with the identity flag off a trade name, logo or custom SEO line would
// pass a name search, so those fields are replaced here rather than filtered.
//
// Two gates meet here. Identity: nothing names the company until the flag is on.
// Approval: a block of copy shows only while its stamp matches its text (approval.ts);
// otherwise it reads [LEGAL PENDING]. `options.draft` (preview only, decided in the
// middleware) shows unapproved copy with a `draft` mark so the template can band it.
// Draft mode never lifts the identity gate.
//
// Legal's blocks are stored word for word and name the company. Order for them: the approval projection,
// then the tokens (values only with the flag on), then, with the flag off, the name mask over every string.
import { approvalOf, LEGAL_BLOCKS } from "./approval";
import { employerName, isCleared, maskName } from "./employer";
import { LAYOUT_DEFAULTS, type HeroPhoto, type Layout, type LegalBlockId, type LegalLink, type Locale, type SiteConfig, type Text, type Vacancy } from "./schema";
import { fillTokens, hasToken } from "./tokens";

type Mark = { draft?: true };
export type PText = Text & Mark;
export interface PBlock {
  title: Text;
  body: Text;
  draft?: true;
}
export type PVacancy = Vacancy & Mark & { payDraft?: true };
/** One of Legal's blocks as a page may show it. `version` is "" unless the text shown is the signed one. */
export type PLegal = PText & { version: string; links: LegalLink[] };

export interface PublicSite {
  employer: string;
  cleared: boolean;
  accent: string;
  logoPath: string | null;
  canonicalHost: string | null;
  /** usdot: null unless the flag is on and the config asks to show it. */
  legal: { usdot: string | null };
  legalCopy: Record<LegalBlockId, PLegal>;
  /** null until the identity flag is on: a phone number or address names the company as surely as its name. */
  contact: (Omit<SiteConfig["contact"], "hours"> & { hours: PText }) | null;
  nav: SiteConfig["nav"];
  home: { eyebrow: PText; title: PText; lede: PText; heroPhoto: (HeroPhoto & Mark) | null; proof: PBlock[]; offer: PBlock[] };
  careers: { intro: PText; proposition: PBlock[]; requirements: PBlock[]; steps: PBlock[]; response: PText };
  vacancies: PVacancy[];
  apply: Omit<SiteConfig["forms"]["apply"], "fallback" | "nextSteps" | "howHeard"> & {
    howHeard: { value: string; label: Text }[];
    /** The labels above are unapproved config text, shown in the preview draft view only. */
    howHeardDraft?: true;
    fallback: PText;
    nextSteps: PText;
  };
  intake: { enabled: boolean };
  seo: { title: PText; description: PText };
  i18n: SiteConfig["i18n"];
  /** Presentation keys with their defaults filled in. */
  layout: Required<Layout>;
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
export const HOW_HEARD_DEFAULTS: Record<string, Text> = {
  indeed: { en: "Indeed", es: "Indeed" },
  facebook: { en: "Facebook", es: "Facebook" },
  google: { en: "Google", es: "Google" },
  referral: { en: "A friend or coworker", es: "Un amigo o compañero" },
  saw_truck: { en: "Saw a truck", es: "Vi un camión" },
  other: { en: "Other", es: "Otro" },
};

/**
 * Replaces {employer}, {phone} and {email} in every string of a value, after `mask` (the name mask while
 * the flag is off; nothing once it is on). Masking every string, not only Legal's, keeps one rule for all.
 */
function fill<T>(value: T, words: Record<string, string>, mask: (s: string) => string): T {
  if (typeof value === "string") {
    return mask(value).replace(/\{(employer|phone|email)\}/g, (_, key: string) => words[key]!) as T;
  }
  if (Array.isArray(value)) return value.map((v) => fill(v, words, mask)) as T;
  if (typeof value === "object" && value !== null) {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, fill(v, words, mask)])) as T;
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

  /** Legal's block: signed text with its tokens filled; the draft view shows unsigned text with a mark; else the label. */
  const legalBlock = (id: LegalBlockId): PLegal => {
    const stored = site.legalCopy[id];
    const filled = (locale: Locale) => fillTokens(stored[locale], site, cleared, locale);
    const real = { en: filled("en"), es: filled("es"), links: stored.links };
    if (approved(id)) return { ...real, version: stored.version };
    if (draft) return { ...real, version: "", draft: true };
    return { ...PENDING, version: "", links: [] };
  };

  const vacancy = (v: Vacancy): PVacancy => {
    const copy = `vacancies.${v.slug}`;
    // A pay line with a gap left in it (Legal's form, JOB-PAY-01) never shows outside the draft view.
    const payOk = v.payTextVersion !== null && approved(`${copy}.payText`) && !hasToken(v.payText.en) && !hasToken(v.payText.es);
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

  return fill<PublicSite>(
    {
      employer: words.employer,
      cleared,
      accent: site.brand.accent,
      logoPath: cleared ? site.brand.logoPath : null,
      canonicalHost: cleared ? site.seo.canonicalHost : null,
      legal: { usdot: cleared && site.legal.showUsdot && site.legal.usdot !== "" ? site.legal.usdot : null },
      legalCopy: Object.fromEntries(LEGAL_BLOCKS.map((id) => [id, legalBlock(id)])) as Record<LegalBlockId, PLegal>,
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
      // Field by field like the rest: only the three presentation keys, never anything else under `layout`.
      layout: {
        homeSections: [...(site.layout?.homeSections ?? LAYOUT_DEFAULTS.homeSections)],
        hero: site.layout?.hero ?? LAYOUT_DEFAULTS.hero,
        density: site.layout?.density ?? LAYOUT_DEFAULTS.density,
      },
    },
    words,
    cleared ? (s) => s : (s) => maskName(s, site),
  );
}
