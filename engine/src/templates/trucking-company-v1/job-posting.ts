// JobPosting structured data. All or nothing: it appears only for a cleared,
// indexable, current vacancy with no placeholder in any field it uses.
// No baseSalary in Part 1.
import type { PublicSite } from "@/sites/public";
import { isPlaceholder, type Locale, type Vacancy } from "@/sites/schema";

export function jobPosting(site: PublicSite, vacancy: Vacancy, locale: Locale, indexable: boolean, today: Date) {
  if (!site.cleared || !indexable) return null;

  const title = vacancy.title[locale];
  const description = locale === "es" ? vacancy.descriptionEs : vacancy.descriptionEn;
  const { datePosted, validThrough, employmentType, city, state, identifier } = vacancy;
  if ([title, description, datePosted, validThrough, employmentType, city, state, identifier].some(isPlaceholder)) return null;
  if (validThrough < today.toISOString().slice(0, 10)) return null;

  return {
    "@context": "https://schema.org",
    "@type": "JobPosting",
    title,
    description,
    datePosted,
    validThrough,
    employmentType,
    jobLocation: {
      "@type": "Place",
      address: { "@type": "PostalAddress", addressLocality: city, addressRegion: state, addressCountry: "US" },
    },
    identifier: { "@type": "PropertyValue", name: site.employer, value: identifier },
    hiringOrganization: { "@type": "Organization", name: site.employer },
    // True only when the page really takes the application.
    directApply: site.intake.enabled,
  };
}
