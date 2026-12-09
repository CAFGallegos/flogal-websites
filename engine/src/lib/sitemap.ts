// Empty unless the site may be indexed. Slugs are validated, so nothing needs escaping.
import { localePath } from "@/i18n/dictionary";
import type { PublicSite } from "@/sites/public";

export function sitemapXml(site: PublicSite, indexable: boolean): string {
  const paths =
    indexable && site.canonicalHost
      ? ["/", "/careers", "/contact", "/privacy", "/sms-terms", ...site.vacancies.map((v) => `/jobs/${v.slug}`)]
      : [];
  const locales = site.i18n.es ? (["en", "es"] as const) : (["en"] as const);
  const urls = paths.flatMap((path) =>
    locales.map((locale) => `<url><loc>https://${site.canonicalHost}${localePath(path, locale)}</loc></url>`),
  );
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls.join("")}</urlset>\n`;
}
