// The Legal rule in code. Every place that names the company goes through here.
import type { SiteConfig } from "./schema";

export const EMPLOYER_PLACEHOLDER = "[Employer]";

export function isCleared(site: SiteConfig): boolean {
  const { publicIdentityCleared, clearedBy, clearedRef, legalName } = site.legal;
  return (
    publicIdentityCleared === true &&
    Boolean(clearedBy?.trim()) &&
    Boolean(clearedRef?.trim()) &&
    Boolean(legalName?.trim()) &&
    !legalName.startsWith("[")
  );
}

export function employerName(site: SiteConfig): string {
  return isCleared(site) ? site.legal.legalName : EMPLOYER_PLACEHOLDER;
}
