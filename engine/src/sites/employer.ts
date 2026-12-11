// The Legal rule in code. Every place that names the company goes through here.
import type { SiteConfig } from "./schema";

export const EMPLOYER_PLACEHOLDER = "[Employer]";

/** Endings that do not tell one company from another: "Acme" and "Acme LLC" are the same name. */
export const COMPANY_SUFFIX = new Set(["llc", "inc", "incorporated", "corp", "corporation", "co", "company", "ltd", "limited", "lp", "llp"]);

export function isCleared(site: SiteConfig): boolean {
  const { publicIdentityCleared, clearedBy, clearedRef, legalRef, legalName } = site.legal;
  return (
    publicIdentityCleared === true &&
    Boolean(clearedBy?.trim()) &&
    Boolean(clearedRef?.trim()) &&
    Boolean(legalRef?.trim()) &&
    Boolean(legalName?.trim()) &&
    !legalName.startsWith("[")
  );
}

export function employerName(site: SiteConfig): string {
  return isCleared(site) ? site.legal.legalName : EMPLOYER_PLACEHOLDER;
}

/** Every way a page could spell the company: the legal name, the same without its suffix, the trade name, the site key. */
function nameForms(site: SiteConfig): string[] {
  const forms = new Set<string>();
  const add = (value: string) => {
    const form = value.trim();
    if (form && !form.startsWith("[")) forms.add(form);
  };
  const legal = site.legal.legalName.trim();
  add(legal);
  const parts = legal.split(/\s+/);
  while (parts.length > 1 && COMPANY_SUFFIX.has(parts.at(-1)!.toLowerCase().replace(/[.,]/g, ""))) parts.pop();
  add(parts.join(" ").replace(/,$/, ""));
  add(site.brand.displayName);
  add(site.siteKey);
  return [...forms].sort((a, b) => b.length - a.length);
}

const escape = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * Legal's blocks are stored word for word, so they name the company. While the flag is off this replaces
 * every spelling of the name with the placeholder. The validator runs the name checks on the masked text,
 * so a spelling this would miss fails the build instead of reaching a page.
 */
export function maskName(value: string, site: SiteConfig): string {
  let out = value;
  for (const form of nameForms(site)) {
    const pattern = escape(form).replace(/\s+/g, "\\s+");
    out = out.replace(new RegExp(`(?<![\\p{L}\\p{N}])${pattern}(?![\\p{L}\\p{N}])`, "giu"), EMPLOYER_PLACEHOLDER);
  }
  return out;
}
