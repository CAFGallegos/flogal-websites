// One page of trucking-company-v1: header, content, footer. Pure: everything it
// shows arrives as a prop, already passed through the identity gate.
import { localePath } from "@/i18n/dictionary";
import { withAttribution, type Attribution } from "@/lib/attribution";
import type { PublicSite } from "@/sites/public";
import type { Locale } from "@/sites/schema";
import { makeView } from "./context";
import { Draft } from "./Draft";
import { Home } from "./Home";
import { Nav } from "./Nav";
import { Careers, Contact, Job, Legal, NotFound } from "./pages";

export type Route =
  | { page: "home" | "careers" | "contact" | "privacy" | "sms-terms" | "not-found" }
  | { page: "job"; slug: string };

export function routePath(route: Route): string {
  if (route.page === "job") return `/jobs/${route.slug}`;
  if (route.page === "home" || route.page === "not-found") return "/";
  return `/${route.page}`;
}

const NAV_PATH = { home: "/", careers: "/careers", contact: "/contact" } as const;

export function PageView({
  site,
  route,
  locale,
  attribution,
  renderedAt,
  indexable = false,
  today = new Date(renderedAt),
}: {
  site: PublicSite;
  route: Route;
  locale: Locale;
  attribution: Attribution;
  renderedAt: number;
  indexable?: boolean;
  today?: Date;
}) {
  const view = makeView(site, locale, attribution, localePath(routePath(route), locale));
  const { t, href } = view;
  const other: Locale = locale === "en" ? "es" : "en";
  const links = site.nav.map((id) => ({ href: href(NAV_PATH[id]), label: t.nav[id] }));
  const affiliation = site.legalCopy["JOB-AFF-01"];
  // JOB-ENG-01 belongs on every Spanish page. Pages with the form carry it there; the rest carry it here.
  const english = site.legalCopy["JOB-ENG-01"];
  const hasForm = route.page === "careers" || (route.page === "job" && site.vacancies.some((v) => v.slug === route.slug));

  let content;
  if (route.page === "home") content = <Home view={view} />;
  else if (route.page === "careers") content = <Careers view={view} renderedAt={renderedAt} />;
  else if (route.page === "contact") content = <Contact view={view} />;
  else if (route.page === "privacy") content = <Legal view={view} kind="privacy" />;
  else if (route.page === "sms-terms") content = <Legal view={view} kind="sms" />;
  else if (route.page === "job") {
    const vacancy = site.vacancies.find((v) => v.slug === route.slug);
    content = vacancy ? (
      <Job view={view} vacancy={vacancy} renderedAt={renderedAt} indexable={indexable} today={today} />
    ) : (
      <NotFound view={view} />
    );
  } else content = <NotFound view={view} />;

  return (
    <>
      <a className="skip" href="#main">
        {t.skip}
      </a>
      <Nav
        employer={site.employer}
        homeHref={href("/")}
        links={links}
        language={
          site.i18n.es
            ? { href: withAttribution(localePath(routePath(route), other), attribution), label: t.otherLanguage, code: other }
            : null
        }
        cta={{ href: href("/careers#apply"), label: t.apply }}
        labels={{ menu: t.menu, nav: t.mainNav }}
      />
      <main id="main" className={site.layout.density === "compact" ? "density-compact" : undefined}>
        {content}
      </main>
      <footer className="footer">
        <div className="footer-inner">
          <div className="footer-top">
            <div className="footer-brand">
              <span className="wordmark">{site.employer}</span>
              <p className="footer-tagline">
                {affiliation[locale]} <Draft on={affiliation.draft} label={t.draft} />
              </p>
              {locale === "es" && !hasForm && (
                <p className="footer-tagline">
                  {english.es} <Draft on={english.draft} label={t.draft} />
                </p>
              )}
              {site.legal.usdot && (
                <p className="footer-tagline">
                  {t.footer.usdot} {site.legal.usdot}
                </p>
              )}
            </div>
            <nav className="footer-nav" aria-label={t.footerNav}>
              <div className="footer-col">
                <span className="footer-col-h">{t.footer.company}</span>
                {links.map((link) => (
                  <a key={link.href} href={link.href}>
                    {link.label}
                  </a>
                ))}
              </div>
              <div className="footer-col">
                <span className="footer-col-h">{t.footer.legal}</span>
                <a href={href("/privacy")}>{t.legal.privacyTitle}</a>
                <a href={href("/sms-terms")}>{t.legal.smsTitle}</a>
              </div>
            </nav>
          </div>
          <div className="footer-bottom">
            <span>
              &#169; {new Date(renderedAt).getUTCFullYear()} {site.employer}
            </span>
          </div>
        </div>
      </footer>
    </>
  );
}
