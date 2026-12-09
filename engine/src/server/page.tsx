// Shared by every route: load the site, build metadata, render the template.
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { dictionary, localePath } from "@/i18n/dictionary";
import { readAttribution, type SearchParams } from "@/lib/attribution";
import type { PublicSite } from "@/sites/public";
import type { Locale } from "@/sites/schema";
import { PageView, routePath, type Route } from "@/templates/trucking-company-v1/PageView";
import { requestSite } from "./request";

export interface PageProps {
  params: Promise<{ locale: string; slug?: string }>;
  searchParams: Promise<SearchParams>;
}

async function context(route: Route, locale: string) {
  const { site, indexable } = await requestSite();
  if (locale !== "en" && !(locale === "es" && site.i18n.es)) notFound();
  if (route.page === "job" && !site.vacancies.some((v) => v.slug === route.slug)) notFound();
  return { site, indexable, locale: locale as Locale };
}

function pageTitle(site: PublicSite, route: Route, locale: Locale): string {
  const t = dictionary[locale];
  switch (route.page) {
    case "careers":
      return t.careers.eyebrow;
    case "contact":
      return t.contact.eyebrow;
    case "privacy":
      return t.legal.privacyTitle;
    case "sms-terms":
      return t.legal.smsTitle;
    case "job":
      return site.vacancies.find((v) => v.slug === route.slug)!.title[locale];
    case "not-found":
      return t.notFound.title;
    default:
      return site.seo.title[locale];
  }
}

const documentTitle = (site: PublicSite, route: Route, locale: Locale) =>
  `${site.employer} | ${pageTitle(site, route, locale)}`;

export async function pageMetadata(route: Route, props: PageProps): Promise<Metadata> {
  const { site, indexable, locale } = await context(route, (await props.params).locale);
  const path = routePath(route);
  const url = (l: Locale) => `https://${site.canonicalHost}${localePath(path, l)}`;
  return {
    title: documentTitle(site, route, locale),
    description: site.seo.description[locale],
    robots: indexable ? undefined : { index: false, follow: false },
    alternates: indexable
      ? { canonical: url(locale), languages: site.i18n.es ? { en: url("en"), es: url("es") } : undefined }
      : undefined,
  };
}

export async function renderPage(route: Route, props: PageProps) {
  const { site, indexable, locale } = await context(route, (await props.params).locale);
  const attribution = readAttribution(await props.searchParams, localePath(routePath(route), locale));
  return (
    <>
      {/* Next ignores a page's generateMetadata on a 404 response, so this title is an element. */}
      {route.page === "not-found" && <title>{documentTitle(site, route, locale)}</title>}
      <PageView site={site} route={route} locale={locale} attribution={attribution} renderedAt={Date.now()} indexable={indexable} />
    </>
  );
}
