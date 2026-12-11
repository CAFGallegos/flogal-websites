// The text pages, after flogalhq.com/careers: eyebrow, H1, sections.
import { Fragment, type ReactNode } from "react";
import type { PLegal, PVacancy } from "@/sites/public";
import { isPlaceholder } from "@/sites/schema";
import { ApplyForm } from "./ApplyForm";
import type { View } from "./context";
import { Copy, Draft } from "./Draft";
import { jobPosting } from "./job-posting";
import { parseDoc, type DocBlock } from "./legal-doc";
import { Linked } from "./Linked";

/** One of Legal's single lines (JOB-EEO-01), with its band in the draft view. */
function LegalLine({ view, line }: { view: View; line: PLegal }) {
  return (
    <p className="legal-line">
      {line[view.locale]} <Draft on={line.draft} label={view.t.draft} />
    </p>
  );
}

function Page({ eyebrow, title, children }: { eyebrow: string; title: string; children: ReactNode }) {
  return (
    <section className="page">
      <div className="page-inner">
        <span className="eyebrow">{eyebrow}</span>
        <h1>{title}</h1>
        {children}
      </div>
    </section>
  );
}

/** On a phone the form is a long scroll down and the header's Apply sits in the menu: one tap to it, same label. */
function ApplyJump({ view }: { view: View }) {
  return (
    <p className="apply-jump-row">
      <a className="button apply-jump glass-lite glass-ctl glass-primary" href="#apply">
        {view.t.apply}
      </a>
    </p>
  );
}

function Apply({ view, renderedAt }: { view: View; renderedAt: number }) {
  return (
    <section id="apply" className="apply">
      <h2 id="apply-title">{view.t.form.title}</h2>
      <ApplyForm view={view} renderedAt={renderedAt} />
    </section>
  );
}

export function Careers({ view, renderedAt }: { view: View; renderedAt: number }) {
  const { site, locale, t, href } = view;
  return (
    <Page eyebrow={t.careers.eyebrow} title={t.careers.title.replace("{employer}", site.employer)}>
      <p>
        <Copy text={site.careers.intro[locale]} />
      </p>
      <Draft on={site.careers.intro.draft} label={t.draft} />
      <ApplyJump view={view} />

      <h2>{t.careers.positions}</h2>
      {site.vacancies.length === 0 ? (
        <p>{t.careers.none}</p>
      ) : (
        <ul className="cards cards--positions">
          {site.vacancies.map((vacancy) => (
          <li key={vacancy.slug}>
            <a className="card position glass-lite on-light accent-tint" href={href(`/jobs/${vacancy.slug}`)}>
              <span className="card-title">{vacancy.title[locale]}</span>
              <span className="card-body">
                {vacancy.city}, {vacancy.state}
              </span>
              <Draft on={vacancy.draft} label={t.draft} />
              <span className="card-link">
                {t.careers.view} <span aria-hidden="true">→</span>
              </span>
            </a>
          </li>
          ))}
        </ul>
      )}

      <h2>{t.careers.offer}</h2>
      <ul className="cards cards--pairs">
        {site.careers.proposition.map((item, i) => (
          <li className="card glass-lite on-light accent-tint" key={i}>
            <h3 className="card-title">
              <Copy text={item.title[locale]} />
            </h3>
            <p className="card-body">
              <Copy text={item.body[locale]} />
            </p>
            <Draft on={item.draft} label={t.draft} />
          </li>
        ))}
      </ul>

      <h2>{t.careers.requirements}</h2>
      <ul>
        {site.careers.requirements.map((item, i) => (
          <li key={i}>
            <strong>
              <Copy text={item.title[locale]} />:
            </strong>{" "}
            <Copy text={item.body[locale]} /> <Draft on={item.draft} label={t.draft} />
          </li>
        ))}
      </ul>

      <h2>{t.careers.steps}</h2>
      <ol>
        {site.careers.steps.map((step, i) => (
          <li key={i}>
            <strong>
              <Copy text={step.title[locale]} />:
            </strong>{" "}
            <Copy text={step.body[locale]} /> <Draft on={step.draft} label={t.draft} />
          </li>
        ))}
      </ol>
      <p>
        <Copy text={site.careers.response[locale]} />
      </p>
      <Draft on={site.careers.response.draft} label={t.draft} />
      <LegalLine view={view} line={site.legalCopy["JOB-EEO-01"]} />

      <Apply view={view} renderedAt={renderedAt} />
    </Page>
  );
}

export function Job({
  view,
  vacancy,
  renderedAt,
  indexable,
  today,
}: {
  view: View;
  vacancy: PVacancy;
  renderedAt: number;
  indexable: boolean;
  today: Date;
}) {
  const { site, locale, t, href } = view;
  const data = jobPosting(site, vacancy, locale, indexable, today);
  const facts = [
    [t.job.location, `${vacancy.city}, ${vacancy.state}`],
    [t.job.type, isPlaceholder(vacancy.employmentType) ? vacancy.employmentType : (t.employmentType[vacancy.employmentType] ?? vacancy.employmentType)],
    [t.job.schedule, vacancy.scheduleText[locale]],
    [t.job.pay, vacancy.payText[locale]],
  ] as const;

  return (
    <Page eyebrow={t.job.eyebrow} title={vacancy.title[locale]}>
      <Draft on={vacancy.draft} label={t.draft} />
      {data && (
        // "<" is escaped so copy can never close the script element.
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }} />
      )}
      <p className="back">
        <a href={href("/careers")}>
          <span aria-hidden="true">←</span> {t.job.back}
        </a>
      </p>
      <dl className="facts glass-lite on-light accent-tint">
        {facts.map(([label, value]) => (
          <div key={label}>
            <dt className="cd-label">{label}</dt>
            <dd className="cd-val">{value}</dd>
          </div>
        ))}
      </dl>
      <Draft on={vacancy.payDraft} label={`${t.job.pay}: ${t.draft}`} />
      <ApplyJump view={view} />

      <h2>{t.job.description}</h2>
      <p>{locale === "es" ? vacancy.descriptionEs : vacancy.descriptionEn}</p>

      <h2>{t.job.requirements}</h2>
      <ul>
        {vacancy.requirements.map((item, i) => (
          <li key={i}>{item[locale]}</li>
        ))}
      </ul>
      <LegalLine view={view} line={site.legalCopy["JOB-EEO-01"]} />

      <Apply view={view} renderedAt={renderedAt} />
    </Page>
  );
}

export function Contact({ view }: { view: View }) {
  const { site, locale, t, href } = view;
  const contact = site.contact;
  return (
    <Page eyebrow={t.contact.eyebrow} title={t.contact.title}>
      <p>
        <Copy text={site.careers.response[locale]} />
      </p>
      <Draft on={site.careers.response.draft} label={t.draft} />
      {contact ? (
        <dl className="facts glass-lite on-light accent-tint">
          <div>
            <dt className="cd-label">{t.contact.phone}</dt>
            <dd className="cd-val">
              {isPlaceholder(contact.phone) ? contact.phone : <a href={`tel:${contact.phone.replace(/[^+0-9]/g, "")}`}>{contact.phone}</a>}
            </dd>
          </div>
          <div>
            <dt className="cd-label">{t.contact.email}</dt>
            <dd className="cd-val">
              <a href={`mailto:${contact.email}`}>{contact.email}</a>
            </dd>
          </div>
          <div>
            <dt className="cd-label">{t.contact.address}</dt>
            <dd className="cd-val">{contact.address}</dd>
          </div>
          <div>
            <dt className="cd-label">{t.contact.hours}</dt>
            <dd className="cd-val">
              {contact.hours[locale]} <Draft on={contact.hours.draft} label={t.draft} />
            </dd>
          </div>
        </dl>
      ) : (
        <p className="contact-pending">{t.contact.pending}</p>
      )}
      <p>
        <a className="button glass-lite glass-ctl glass-primary" href={href("/careers#apply")}>
          {t.apply}
        </a>
      </p>
    </Page>
  );
}

/**
 * The site's own notice (JOB-PRV-01 or JOB-SMS-T1), as Legal wrote it: Legal's title, version line and
 * section headings. Until it is signed (and outside the draft view) the page shows its name and the label.
 */
export function Legal({ view, kind }: { view: View; kind: "privacy" | "sms" }) {
  const { site, locale, t, href } = view;
  const notice = site.legalCopy[kind === "privacy" ? "JOB-PRV-01" : "JOB-SMS-T1"];
  const doc = parseDoc(notice[locale]);
  const name = kind === "privacy" ? t.legal.privacyTitle : t.legal.smsTitle;
  const linked = (text: string) => <Linked text={text} links={notice.links} locale={locale} href={href} />;
  // Anchors from Legal's own numbering ("3. Contact" is #s-3), so a section can be linked to: an empty marker
  // before the heading, so Legal's heading markup stays exactly as it was. No visible change.
  const anchor = (text: string) => {
    const n = /^(\d+)\. /.exec(text)?.[1];
    return n ? <span className="doc-anchor" id={`s-${n}`} /> : null;
  };
  const block = (b: DocBlock, i: number) => {
    switch (b.kind) {
      case "heading":
        return (
          <Fragment key={i}>
            {anchor(b.text)}
            <h2>{b.text}</h2>
          </Fragment>
        );
      case "lead":
        return (
          <Fragment key={i}>
            {anchor(b.lead)}
            <p>
              <strong>{b.lead}</strong> {linked(b.rest)}
            </p>
          </Fragment>
        );
      case "list":
        return (
          <ul key={i}>
            {b.items.map((item, j) => (
              <li key={j}>{linked(item)}</li>
            ))}
          </ul>
        );
      case "paragraph":
        return <p key={i}>{linked(b.text)}</p>;
    }
  };
  // A notice that is not a notice (the label, or a one-line text) is shown under the page's own name.
  const titled = doc.title !== null && doc.meta !== null;

  return (
    <section className="page">
      <div className="page-inner">
        <span className="eyebrow">{t.legal.eyebrow}</span>
        <article className="legal-doc">
          <h1>{titled ? doc.title : name}</h1>
          {titled ? (
            <>
              <p className="legal-meta">{doc.meta}</p>
              {doc.sections.flat().map(block)}
            </>
          ) : (
            <p>{notice[locale]}</p>
          )}
        </article>
        <Draft on={notice.draft} label={t.draft} />
        {/* A way out at the end of a long notice, with the 404 page's existing words. */}
        <p className="back doc-back">
          <a href={href("/")}>
            <span aria-hidden="true">←</span> {t.notFound.link}
          </a>
        </p>
      </div>
    </section>
  );
}

export function NotFound({ view }: { view: View }) {
  const { t, href } = view;
  return (
    <Page eyebrow="404" title={t.notFound.title}>
      <p>{t.notFound.body}</p>
      <p>
        <a href={href("/")}>{t.notFound.link}</a>
      </p>
    </Page>
  );
}
