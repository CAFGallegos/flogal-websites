// What every part of a page needs, passed down as one object.
import { dictionary, localePath, type Dictionary } from "@/i18n/dictionary";
import { withAttribution, type Attribution } from "@/lib/attribution";
import type { PublicSite } from "@/sites/public";
import type { Locale } from "@/sites/schema";

export interface View {
  site: PublicSite;
  locale: Locale;
  t: Dictionary;
  attribution: Attribution;
  /** Internal link: language prefix plus anything we are carrying. */
  href: (path: string) => string;
}

export function makeView(site: PublicSite, locale: Locale, attribution: Attribution): View {
  return {
    site,
    locale,
    t: dictionary[locale],
    attribution,
    href: (path) => withAttribution(localePath(path, locale), attribution),
  };
}
