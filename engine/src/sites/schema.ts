// The site config and its runtime validator. The schema is the allowlist: an
// unknown key at any depth is an error, and `prebuild` fails on any error.
import { approvalOf, LEGAL_BLOCKS, LEGAL_FORMS, type Stamp } from "./approval";
import { COMPANY_SUFFIX, isCleared, maskName } from "./employer";
import { hasToken, tokensIn } from "./tokens";

export type { Stamp };
export type Locale = "en" | "es";
export type Text = Record<Locale, string>;

export type LegalBlockId = (typeof LEGAL_BLOCKS)[number];
export type LegalFormId = (typeof LEGAL_FORMS)[number];
/** The site's own pages a phrase in Legal's text may link to. */
export const LEGAL_PAGES = ["privacy", "sms-terms"] as const;
export type LegalPage = (typeof LEGAL_PAGES)[number];
/** A phrase of Legal's text (it must appear exactly once in that language) and the page it links to. */
export interface LegalLink {
  en: string;
  es: string;
  to: LegalPage;
}
/** One of Legal's blocks, word for word, with Legal's version label. */
export interface LegalText extends Text {
  version: string;
  links: LegalLink[];
}
export const TOKEN_KINDS = ["date", "text", "email", "phone"] as const;
/** A value for one of Legal's tokens. Shown only with the identity flag on; until then, or while empty, the placeholder. */
export interface TokenValue {
  kind: (typeof TOKEN_KINDS)[number];
  /** "" until known. A date is YYYY-MM-DD. */
  value: string;
  /** Shown instead of the value. Never names the company. */
  placeholder: string;
}
export interface Block {
  title: Text;
  body: Text;
}

export const NAV_IDS = ["home", "careers", "contact"] as const;
export type NavId = (typeof NAV_IDS)[number];

export const APPLY_FIELDS = [
  "first_name", "last_name", "mobile", "email", "city", "cdl_a",
  "years_class_a", "dump_experience", "earliest_start", "how_heard", "sms_consent",
] as const;
export type ApplyFieldId = (typeof APPLY_FIELDS)[number];

/** The home page's sections under the hero, in the order a site lists them. */
export const HOME_SECTIONS = ["proof", "offer", "steps"] as const;
export type HomeSection = (typeof HOME_SECTIONS)[number];

/**
 * Presentation only: how the same template looks for one company. Every key is optional and its default is the
 * render from before the keys existed, so a config without `layout` looks exactly as it did. Never identity,
 * legal, intake or contact: those stay in their own sections and gates.
 */
export interface Layout {
  /** Which home sections show, in this order. Default: proof, offer, steps. */
  homeSections?: HomeSection[];
  /** Hero words on the left (default) or centered. */
  hero?: "left" | "center";
  /** Card and section spacing. Default comfortable. */
  density?: "comfortable" | "compact";
}
export const LAYOUT_DEFAULTS: Required<Layout> = { homeSections: [...HOME_SECTIONS], hero: "left", density: "comfortable" };

export interface HeroPhoto {
  src: string;
  sources: { src: string; width: number }[];
  width: number;
  height: number;
  /** Photo credit line. */
  caption: Text;
  /** Image-edit disclosure, when the picture was edited. */
  note: Text | null;
}

export interface Vacancy {
  title: Text;
  slug: string;
  city: string;
  state: string;
  employmentType: string;
  scheduleText: Text;
  payText: Text;
  /** Version of the Legal-approved pay wording. null = payText must be a placeholder. */
  payTextVersion: string | null;
  requirements: Text[];
  descriptionEn: string;
  descriptionEs: string;
  datePosted: string;
  validThrough: string;
  identifier: string;
  public: boolean;
}

export interface SiteConfig {
  siteKey: string;
  companyId: string;
  template: "trucking-company-v1";
  brand: { logoPath: string | null; accent: string; displayName: string };
  legal: {
    publicIdentityCleared: boolean;
    /**
     * The flag needs all three references (02 Legal, 2026-12-10):
     * clearedBy: who signed for the employer, "<name>, <title>, <legal name>" (the employer's Manager);
     * clearedRef: the employer's signed Careers Website Authorization, by file name and date;
     * legalRef: Legal's answers file that cleared the wording, by file name and date.
     * The expected values for each site are in engine/README.md ("The identity flag"); src/ names no company.
     */
    clearedBy: string | null;
    clearedRef: string | null;
    legalRef: string | null;
    legalName: string;
    /** Digits only, or "". Shown in the footer only with the flag on and showUsdot on. */
    usdot: string;
    showUsdot: boolean;
    /** Values for the tokens in Legal's blocks, keyed by the token exactly as Legal writes it. */
    tokens: Record<string, TokenValue>;
  };
  /** Legal's blocks, word for word, keyed by Legal's id. */
  legalCopy: Record<LegalBlockId | LegalFormId, LegalText>;
  /** Text-message wording for the messaging work (MSG-1). Stored only: no page shows it and nothing stamps it here. */
  messaging: { "JOB-SMS-02": { version: string; firstText: Text; help: Text; stop: Text } };
  contact: { phone: string; email: string; address: string; hours: Text };
  nav: NavId[];
  home: { eyebrow: Text; title: Text; lede: Text; heroPhoto: HeroPhoto | null; proof: Block[]; offer: Block[] };
  careers: { intro: Text; proposition: Block[]; requirements: Block[]; steps: Block[]; response: Text };
  vacancies: Vacancy[];
  forms: {
    apply: {
      fields: ApplyFieldId[];
      howHeard: { value: string; label: Text }[];
      formVersion: string;
      fallback: Text;
      nextSteps: Text;
    };
  };
  intake: { enabled: boolean; endpoint: string; siteToken: null };
  seo: { canonicalHost: string; title: Text; description: Text };
  i18n: { default: "en"; es: boolean };
  /** Optional presentation keys (see Layout). */
  layout?: Layout;
  /** Legal's sign-off per block of copy, keyed by block id (see approval.ts). Only `npm run stamp` makes these. */
  approvals: Record<string, Stamp>;
}

export type DomainMap = Record<string, { site: string; kind: "canonical" | "alias" }>;

/** The text still has a gap in it. */
export const isPlaceholder = (value: string): boolean => /\[(PENDING: [^\]]+|LEGAL PENDING)\]/.test(value);

/** The text is nothing but a gap. Only this excuses a value from a rule. */
const isOnlyPlaceholder = (value: string): boolean => /^\[(PENDING: [^[\]]+|LEGAL PENDING)\]$/.test(value.trim());

/** For pay, the marker names one owner and nothing else, so no claim fits inside it. */
const isPayPlaceholder = (value: string): boolean => /^\[(PENDING: \p{L}{1,20}|LEGAL PENDING)\]$/u.test(value.trim());

// ---- shape -----------------------------------------------------------------

type Check = (value: unknown, path: string, errors: string[]) => void;

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

const str: Check = (v, p, e) => {
  if (typeof v !== "string" || v.trim() === "") e.push(`${p}: expected a non-empty string`);
};
const bool: Check = (v, p, e) => {
  if (typeof v !== "boolean") e.push(`${p}: expected true or false`);
};
const positive: Check = (v, p, e) => {
  if (typeof v !== "number" || !Number.isInteger(v) || v <= 0) e.push(`${p}: expected a positive whole number`);
};
const nil: Check = (v, p, e) => {
  if (v !== null) e.push(`${p}: must be null (never store a token in config)`);
};
const pattern = (re: RegExp, what: string): Check => (v, p, e) => {
  if (typeof v !== "string" || !re.test(v)) e.push(`${p}: expected ${what}`);
};
const oneOf = (...allowed: string[]): Check => (v, p, e) => {
  if (typeof v !== "string" || !allowed.includes(v)) e.push(`${p}: expected one of ${allowed.join(", ")}`);
};
const nullable = (check: Check): Check => (v, p, e) => {
  if (v !== null) check(v, p, e);
};
const list = (item: Check, length?: number): Check => (v, p, e) => {
  if (!Array.isArray(v)) return void e.push(`${p}: expected a list`);
  if (length !== undefined && v.length !== length) e.push(`${p}: the template needs exactly ${length} entries`);
  v.forEach((entry, i) => item(entry, `${p}[${i}]`, e));
};
/** A key that may be left out (presentation keys only). */
const OPTIONAL = new WeakSet<Check>();
const optional = (check: Check): Check => {
  const wrapped: Check = (v, p, e) => check(v, p, e);
  OPTIONAL.add(wrapped);
  return wrapped;
};
const record = (shape: Record<string, Check>): Check => (v, p, e) => {
  if (!isRecord(v)) return void e.push(`${p || "config"}: expected an object`);
  const at = (key: string) => (p ? `${p}.${key}` : key);
  for (const key of Object.keys(v)) if (!Object.hasOwn(shape, key)) e.push(`${at(key)}: unknown key`);
  for (const [key, check] of Object.entries(shape)) {
    if (!Object.hasOwn(v, key)) {
      if (!OPTIONAL.has(check)) e.push(`${at(key)}: missing`);
    } else check(v[key], at(key), e);
  }
};
const noRepeats = (check: Check): Check => (v, p, e) => {
  check(v, p, e);
  if (Array.isArray(v) && new Set(v).size !== v.length) e.push(`${p}: lists a section twice`);
};

const text = record({ en: str, es: str });
const block = record({ title: text, body: text });
/** A string that may be empty. */
const anyStr: Check = (v, p, e) => {
  if (typeof v !== "string") e.push(`${p}: expected a string`);
};
const legalText = record({
  version: pattern(/^v\d+$/, "a version such as v1"),
  en: str,
  es: str,
  links: list(record({ en: str, es: str, to: oneOf(...LEGAL_PAGES) })),
});
/** Exactly the keys named, each with the same check. */
const keyed = (keys: readonly string[], check: Check): Check =>
  record(Object.fromEntries(keys.map((key) => [key, check])));
const TOKEN_KEY = /^\[[A-Z][A-Z0-9_ ]*\]$/;
const tokenMap: Check = (v, p, e) => {
  if (!isRecord(v)) return void e.push(`${p}: expected an object`);
  for (const [key, entry] of Object.entries(v)) {
    if (!TOKEN_KEY.test(key)) e.push(`${p}.${key}: a token is written as Legal writes it, such as [EFFECTIVE_DATE]`);
    record({ kind: oneOf(...TOKEN_KINDS), value: anyStr, placeholder: pattern(/^\[[^[\]{}\n]+\]$/, "a placeholder in square brackets") })(
      entry,
      `${p}.${key}`,
      e,
    );
  }
};
const httpsUrl = pattern(/^https:\/\/[a-z0-9.-]+(\/[A-Za-z0-9._~\-/]*)?$/, "an https URL with no query");
const sharedAsset = pattern(/^\/shared\/(logos|photos)\/[a-z0-9][a-z0-9._-]*$/i, "a file under /shared/logos or /shared/photos");
const isoDate = (v: unknown, p: string, e: string[]) => {
  if (typeof v === "string" && isOnlyPlaceholder(v)) return;
  pattern(/^\d{4}-\d{2}-\d{2}$/, "YYYY-MM-DD or a placeholder")(v, p, e);
};

const siteShape = record({
  siteKey: pattern(/^[a-z][a-z0-9-]{1,30}$/, "a short lowercase key"),
  companyId: pattern(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/, "a uuid"),
  template: oneOf("trucking-company-v1"),
  brand: record({ logoPath: nullable(sharedAsset), accent: pattern(/^#[0-9A-Fa-f]{6}$/, "a #RRGGBB colour"), displayName: str }),
  legal: record({
    publicIdentityCleared: bool,
    clearedBy: nullable(str),
    clearedRef: nullable(str),
    legalRef: nullable(str),
    legalName: str,
    usdot: pattern(/^(\d{1,8})?$/, "digits only, or empty"),
    showUsdot: bool,
    tokens: tokenMap,
  }),
  legalCopy: keyed([...LEGAL_BLOCKS, ...LEGAL_FORMS], legalText),
  messaging: record({
    "JOB-SMS-02": record({ version: pattern(/^v\d+$/, "a version such as v1"), firstText: text, help: text, stop: text }),
  }),
  contact: record({
    phone: pattern(/^(\+?[0-9() .-]{7,20}|\[(PENDING: [^\]]+|LEGAL PENDING)\])$/, "a phone number or a placeholder"),
    email: pattern(/^[A-Za-z0-9._+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/, "a plain email address"),
    address: str,
    hours: text,
  }),
  nav: list(oneOf(...NAV_IDS)),
  home: record({
    eyebrow: text,
    title: text,
    lede: text,
    heroPhoto: nullable(
      record({
        src: sharedAsset,
        sources: list(record({ src: sharedAsset, width: positive })),
        width: positive,
        height: positive,
        caption: text,
        note: nullable(text),
      }),
    ),
    proof: list(block, 3),
    offer: list(block, 3),
  }),
  careers: record({ intro: text, proposition: list(block, 6), requirements: list(block), steps: list(block, 3), response: text }),
  vacancies: list(
    record({
      title: text,
      slug: pattern(/^[a-z0-9]+(-[a-z0-9]+)*$/, "a lowercase slug"),
      city: str,
      state: str,
      employmentType: str,
      scheduleText: text,
      payText: text,
      payTextVersion: nullable(str),
      requirements: list(text),
      descriptionEn: str,
      descriptionEs: str,
      datePosted: isoDate,
      validThrough: isoDate,
      identifier: str,
      public: bool,
    }),
  ),
  forms: record({
    apply: record({
      fields: list(oneOf(...APPLY_FIELDS)),
      howHeard: list(record({ value: pattern(/^[a-z0-9_]+$/, "a lowercase value"), label: text })),
      formVersion: str,
      fallback: text,
      nextSteps: text,
    }),
  }),
  intake: record({ enabled: bool, endpoint: httpsUrl, siteToken: nil }),
  seo: record({ canonicalHost: str, title: text, description: text }),
  i18n: record({ default: oneOf("en"), es: bool }),
  layout: optional(
    record({
      homeSections: optional(noRepeats(list(oneOf(...HOME_SECTIONS)))),
      hero: optional(oneOf("left", "center")),
      density: optional(oneOf("comfortable", "compact")),
    }),
  ),
  approvals: (v, p, e) => {
    if (!isRecord(v)) return void e.push(`${p}: expected an object`);
    for (const [id, stamp] of Object.entries(v)) {
      record({
        sha256: pattern(/^[0-9a-f]{64}$/, "a lowercase sha256"),
        by: str,
        ref: str,
        at: pattern(/^\d{4}-\d{2}-\d{2}$/, "YYYY-MM-DD"),
      })(stamp, `${p}.${id}`, e);
    }
  },
});

// ---- rules -----------------------------------------------------------------

/** Paths that never reach a page, or are gated field by field in public.ts. */
const anyOf = (alternatives: string[]) => new RegExp(`^(?:${alternatives.map((a) => `(?:${a})`).join("|")})$`);
const NOT_RENDERED = anyOf([
    String.raw`siteKey|companyId|template|brand\.displayName`,
    String.raw`legal\.(legalName|clearedBy|clearedRef|legalRef|usdot)`,
    // A token's value shows only with the flag on (public.ts); its placeholder always shows, so it is checked.
    String.raw`legal\.tokens\..+\.(kind|value)`,
    String.raw`legalCopy\.[^.]+\.(version|links\[\d+\]\.to)`,
    // Legal's forms and the text-message wording are stored, never shown.
    ...LEGAL_FORMS.map((id) => String.raw`legalCopy\.${id}\..*`),
    String.raw`messaging\..*`,
    String.raw`intake\.endpoint|seo\.canonicalHost|vacancies\[\d+\]\.payTextVersion|approvals\..*`,
]);
/** Legal's text as written: it names the company, so its name checks run on what the identity gate leaves of it. */
const VERBATIM = new RegExp(`^legalCopy\\.(?:${LEGAL_BLOCKS.join("|")})\\.(?:en|es)$`);
// Carrier credentials: the federal registry's acronym in any spelling, or its prefixes before a
// number, with or without dots, spaces, "#" or "No.". A "DOT physical" is not a credential.
const CREDENTIAL =
  /\bu\.?\s?s\.?\s?d\.?\s?o\.?\s?t(?!\p{L})|\b(?:d\.?\s?o\.?\s?t|m\.?\s?c)(?!\p{L})[\s#:.-]*(?:(?:número|numero|number|núm|num|no)(?!\p{L})[\s#:.-]*)?\d{3,}/iu;
const EM_DASH = String.fromCharCode(0x2014);

function strings(value: unknown, path: string, out: [string, string][]) {
  if (typeof value === "string") out.push([path, value]);
  else if (Array.isArray(value)) value.forEach((v, i) => strings(v, `${path}[${i}]`, out));
  else if (isRecord(value)) for (const [k, v] of Object.entries(value)) strings(v, path ? `${path}.${k}` : k, out);
}

// Dollar amounts and pay-rate wording, English and Spanish. Blunt on purpose: until Legal rules
// on how pay may be stated, only a vacancy's approved pay line may say it (OPS, 2026-12-08).
// \b only knows ASCII letters, so word edges are spelled out to cover accents (día, dólares).
const START = String.raw`(?<![\p{L}\p{N}])`;
const END = String.raw`(?![\p{L}\p{N}])`;
const word = (alternatives: string) => `${START}(?:${alternatives})${END}`;
const UNIT = String.raw`hour|hr|week|wk|mile|mi|load|trip|stop|delivery`;
const PAY_WORDING = new RegExp(
  [
    // currency symbols (ASCII, fullwidth, and the common others) and decimal amounts such as 25.50
    String.raw`[$\uFF04\u20AC\u00A3\u00A5\u20B1]`,
    String.raw`${START}\d+\.\d{2}${END}`,
    // currency words and codes, and "75k"
    word(String.raw`usd|dollars?|bucks|cents?|euros?|pesos?|d[oó]lares?|centavos?`),
    word(String.raw`\d+(?:[.,]\d+)?\s?k`),
    // rates: per hour, a week, by the mile, every week, 25/hr, cpm, weekly
    word(String.raw`per\s+(?:${UNIT})|by\s+the\s+(?:${UNIT}|day)|(?:a|an|each|every)\s+(?:${UNIT})`),
    String.raw`(?<=\s|\d)\/\s?(?:hr|hour|wk|week|mi|mile)${END}`,
    word(String.raw`cpm|weekly|hourly|biweekly|semanal(?:es)?|quincenal(?:es)?`),
    // Spanish rates
    word(String.raw`por\s+(?:hora|semana|milla|carga|viaje|parada|entrega)|cada\s+(?:hora|semana|milla|viaje|carga)|a\s+la\s+semana|la\s+milla`),
    // a pay verb followed by a number: "Earn 1500", "Pays 25", "Pago de 30"
    String.raw`${START}(?:earn\p{L}*|pay|pays|paid|paying|gana\p{L}*|paga\p{L}*|pago|pagamos)[^\p{L}\p{N}]{1,3}(?:(?:up\s+to|of|from|hasta|de|desde)[^\p{L}\p{N}]+)?\d`,
  ].join("|"),
  "iu",
);

/** True when the text states an amount or a pay rate. */
export const payWording = (value: string): boolean => PAY_WORDING.test(value);

/** Once a company is cleared, these may carry its name: its own domain. */
const OWN_ADDRESS = /^contact\.email$/;

const words = (value: string): string[] =>
  value
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/\bl\.\s?l\.\s?c\b\.?/g, "llc")
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);

/** True when `value` names the company: with or without its suffix, spaced, hyphenated or run together. */
function mentions(value: string, name: string): boolean {
  if (isOnlyPlaceholder(name)) return false;
  const core = words(name.replace(/\[[^\]]*\]/g, " "));
  while (core.length > 1 && COMPANY_SUFFIX.has(core.at(-1)!)) core.pop();
  if (core.length === 0) return false;
  const found = words(value);
  if (` ${found.join(" ")} `.includes(` ${core.join(" ")} `)) return true;
  const run = core.join("");
  return run.length >= 6 && found.join("").includes(run);
}

const hasWords = (haystack: string[], needle: string[]) => needle.length > 0 && ` ${haystack.join(" ")} `.includes(` ${needle.join(" ")} `);

/**
 * A phone number, email address or street line pasted into copy. Contact details are only
 * allowed to reach a page through contact.*, which the public projection gates on the flag.
 */
function contactDetail(value: string, contact: SiteConfig["contact"]): boolean {
  if (/[^\s@]+@[^\s@]+/.test(value)) return true;
  const runs = (value.match(/\d(?:[\d\s().-]*\d)?/g) ?? []).map((run) => run.replace(/\D/g, ""));
  if (runs.some((digits) => digits.length >= 10)) return true;
  const phone = isOnlyPlaceholder(contact.phone) ? "" : contact.phone.replace(/\D/g, "");
  if (phone.length >= 7 && runs.some((digits) => digits.includes(phone.slice(-7)))) return true;
  if (isOnlyPlaceholder(contact.address)) return false;
  const found = words(value);
  return contact.address
    .split(/[,;\n]/)
    .map(words)
    .some((segment) => segment.length >= 2 && segment.some((w) => /\d/.test(w)) && hasWords(found, segment));
}

function rules(site: SiteConfig, errors: string[]) {
  const all: [string, string][] = [];
  strings(site, "", all);

  // Copy approval. The word lists below are an early warning for text nobody has signed off yet;
  // the stamp is the gate (the public projection drops any block whose stamp does not match).
  const standing = approvalOf(site);
  for (const id of Object.keys(site.approvals)) {
    if (!standing.has(id)) errors.push(`approvals.${id}: no such block of copy`);
  }
  const signedOff = new Set<string>();
  for (const { unit, status } of standing.values()) {
    if (status === "stale") errors.push(`approvals.${unit.id}: the text changed after it was approved; stamp it again once Legal signs`);
    if (status === "approved") for (const [path] of unit.leaves) signedOff.add(path);
  }
  // Pay needs its approved version label as well as the stamp.
  site.vacancies.forEach((v, i) => {
    if (v.payTextVersion === null) for (const l of ["en", "es"]) signedOff.delete(`vacancies[${i}].payText.${l}`);
  });
  if (site.legal.publicIdentityCleared) {
    site.vacancies.forEach((v) => {
      if (v.payTextVersion === null) standing.delete(`vacancies.${v.slug}.payText`);
    });
    for (const { unit, status } of standing.values()) {
      if (status === "missing") errors.push(`${unit.id}: not approved (the identity flag needs every block of copy stamped)`);
    }
  }

  for (const [path, value] of all) {
    if (value.includes(EM_DASH)) errors.push(`${path}: em dash`);
    if (NOT_RENDERED.test(path)) continue;
    if (CREDENTIAL.test(value)) errors.push(`${path}: looks like a carrier credential number (Legal owns those)`);
    if (!site.legal.publicIdentityCleared && !path.startsWith("contact.") && contactDetail(value, site.contact)) {
      errors.push(`${path}: contact detail in copy while the identity flag is off (use {phone} or {email})`);
    }
    if (!signedOff.has(path) && payWording(value)) errors.push(`${path}: pay wording outside an approved pay line (Legal rules on pay first)`);
    if (site.legal.publicIdentityCleared && OWN_ADDRESS.test(path)) continue;
    // Legal's own text names the company on purpose. What must hold is that the identity gate leaves no
    // spelling of it behind: checked on the masked text, flag on or off, so a missed spelling fails here.
    const named = VERBATIM.test(path) ? maskName(value, site) : value;
    if (named.toLowerCase().includes(site.siteKey)) errors.push(`${path}: contains the site key (use {employer})`);
    if (mentions(named, site.legal.legalName)) errors.push(`${path}: contains the legal name (use {employer})`);
    if (mentions(named, site.brand.displayName)) errors.push(`${path}: contains the trade name (use {employer})`);
  }

  legalRules(site, errors);

  if (site.legal.publicIdentityCleared) {
    if (!site.legal.clearedBy?.trim()) errors.push("legal.clearedBy: required when the identity flag is on (who cleared the name)");
    if (!site.legal.clearedRef?.trim()) errors.push("legal.clearedRef: required when the identity flag is on (the signed authorization)");
    if (!site.legal.legalRef?.trim()) errors.push("legal.legalRef: required when the identity flag is on (Legal's file that cleared the wording)");
    if (isPlaceholder(site.legal.legalName)) errors.push("legal.legalName: a placeholder cannot be cleared");
    if (!/^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(site.seo.canonicalHost)) errors.push("seo.canonicalHost: a real host is required when the flag is on");
    if (isCleared(site) === false) errors.push("legal: the identity gate would still hide the name");
  }

  // OPS, 2026-12-08: no logo file reaches the engine host until Legal rules on affiliation.
  if (site.brand.logoPath !== null) errors.push("brand.logoPath: no logo files yet (Legal has not ruled on affiliation); leave it null");

  if (site.intake.enabled) errors.push("intake.enabled: Part 1 has no apply route, so it must stay false");

  const slugs = new Set<string>();
  site.vacancies.forEach((v, i) => {
    if (slugs.has(v.slug)) errors.push(`vacancies[${i}].slug: duplicate slug`);
    slugs.add(v.slug);
    const payApproved = signedOff.has(`vacancies[${i}].payText.en`) && signedOff.has(`vacancies[${i}].payText.es`);
    if (!payApproved && !(isPayPlaceholder(v.payText.en) && isPayPlaceholder(v.payText.es))) {
      errors.push(`vacancies[${i}].payText: needs an approved payTextVersion and a matching stamp, or stay a placeholder`);
    }
    // Legal's pay form (JOB-PAY-01) has gaps for the numbers. A line with a gap left is never signed.
    if (standing.get(`vacancies.${v.slug}.payText`)?.status === "approved" && (hasToken(v.payText.en) || hasToken(v.payText.es))) {
      errors.push(`vacancies[${i}].payText: fill every [TOKEN] before the pay line is stamped`);
    }
  });
}

const PLAIN_EMAIL = /^[A-Za-z0-9._+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/;
const TOKEN_VALUE: Record<TokenValue["kind"], [RegExp, string]> = {
  date: [/^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/, "a date as YYYY-MM-DD"],
  email: [PLAIN_EMAIL, "a plain email address"],
  phone: [/^\+?[0-9() .-]{7,20}$/, "a phone number"],
  text: [/^[^[\]{}<>\n\r]+$/, "one line with no brackets or braces"],
};

/** Legal's blocks: their links, their tokens, USDOT. */
function legalRules(site: SiteConfig, errors: string[]) {
  for (const id of [...LEGAL_BLOCKS, ...LEGAL_FORMS]) {
    site.legalCopy[id].links.forEach((link, i) => {
      for (const l of ["en", "es"] as const) {
        if (site.legalCopy[id][l].split(link[l]).length !== 2) {
          errors.push(`legalCopy.${id}.links[${i}].${l}: must appear exactly once in the text it links`);
        }
      }
    });
  }

  const tokens = site.legal.tokens;
  for (const [token, entry] of Object.entries(tokens)) {
    const at = `legal.tokens.${token}`;
    const [format, what] = TOKEN_VALUE[entry.kind];
    if (entry.value !== "" && !format.test(entry.value)) errors.push(`${at}.value: expected ${what}`);
    if (CREDENTIAL.test(entry.value)) errors.push(`${at}.value: looks like a carrier credential number (Legal owns those)`);
  }
  // Every gap in a block that is shown needs an entry, and a value before the name goes public.
  const used = new Set(LEGAL_BLOCKS.flatMap((id) => [...tokensIn(site.legalCopy[id].en), ...tokensIn(site.legalCopy[id].es)]));
  for (const token of used) {
    if (!Object.hasOwn(tokens, token)) errors.push(`legal.tokens.${token}: used in Legal's text but has no entry`);
    else if (site.legal.publicIdentityCleared && tokens[token]!.value === "") {
      errors.push(`legal.tokens.${token}: needs a value before the identity flag is on`);
    }
  }

  if (site.legal.showUsdot && site.legal.usdot === "") errors.push("legal.showUsdot: there is no legal.usdot to show");
}

export function validateSite(input: unknown): string[] {
  const errors: string[] = [];
  siteShape(input, "", errors);
  if (errors.length === 0) rules(input as SiteConfig, errors);
  return errors;
}

const HOST = /^[a-z0-9-]+(\.[a-z0-9-]+)*$/;

export function validateDomains(input: unknown, sites: Record<string, unknown>): string[] {
  if (!isRecord(input)) return ["domains: expected an object"];
  const errors: string[] = [];
  const canonical = new Map<string, string>();
  const used = new Set<string>();

  for (const [host, entry] of Object.entries(input)) {
    if (!HOST.test(host)) errors.push(`${host}: host must be lowercase, with no port or trailing dot`);
    record({ site: str, kind: oneOf("canonical", "alias") })(entry, host, errors);
    if (!isRecord(entry) || typeof entry.site !== "string") continue;
    if (!Object.hasOwn(sites, entry.site)) errors.push(`${host}: unknown site`);
    used.add(entry.site);
    if (entry.kind === "canonical") {
      if (canonical.has(entry.site)) errors.push(`${host}: two canonical hosts for one site`);
      canonical.set(entry.site, host);
    }
  }
  for (const site of used) if (!canonical.has(site)) errors.push(`${site}: aliases but no canonical host`);

  for (const [key, source] of Object.entries(sites)) {
    const site = source as SiteConfig;
    const host = canonical.get(key);
    if (used.has(key) && !site.legal?.publicIdentityCleared) {
      errors.push(`${key}: the identity flag is off, so no domain may point at it (a host name names the company)`);
    }
    if (site.legal?.publicIdentityCleared && host && site.seo.canonicalHost !== host) {
      errors.push(`${key}: seo.canonicalHost does not match the canonical host in the domain map`);
    }
  }
  return errors;
}
