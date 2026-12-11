// Gaps Legal leaves in its text for a value, such as an effective date or a phone number. The config
// keys them by Legal's exact token, so the text is stored (and stamped) with the token in it and the
// value is filled in at render time, after the approval projection, through the identity gate.
import type { Locale, SiteConfig } from "./schema";

/** A token as Legal writes it: capitals, digits, spaces or underscores in square brackets. */
export const TOKEN = /\[[A-Z][A-Z0-9_ ]*\]/g;
export const hasToken = (value: string): boolean => new RegExp(TOKEN.source).test(value);
export const tokensIn = (value: string): string[] => value.match(TOKEN) ?? [];

const MONTHS: Record<Locale, string[]> = {
  en: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],
  es: ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"],
};

/** "2026-12-10" reads "Dec 10, 2026" and "10 dic 2026" (docs/glossary.md: short dates, no digits-only form). */
export function formatDate(iso: string, locale: Locale): string {
  const [year, month, day] = iso.split("-").map(Number);
  const name = MONTHS[locale][month! - 1]!;
  return locale === "en" ? `${name} ${day}, ${year}` : `${day} ${name} ${year}`;
}

/** Fills each token: its value once the identity flag is on, its placeholder until then or while it has no value. */
export function fillTokens(text: string, site: SiteConfig, cleared: boolean, locale: Locale): string {
  return text.replace(TOKEN, (token) => {
    const entry = Object.hasOwn(site.legal.tokens, token) ? site.legal.tokens[token] : undefined;
    if (!entry) return token; // the validator refuses an unknown token in a block that is shown
    if (!cleared || entry.value === "") return entry.placeholder;
    return entry.kind === "date" ? formatDate(entry.value, locale) : entry.value;
  });
}
