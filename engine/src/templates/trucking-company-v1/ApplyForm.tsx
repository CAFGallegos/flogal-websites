// Part 1: the form can be filled in but cannot send. There is no submit button,
// no action and no script, so typed values never leave the browser. method="post"
// keeps them out of the address bar even if a browser submitted it.
// The apply route, receipt and retry behaviour arrive with Part 2.
//
// Consent capture (Legal, JOB-SMS-01 rules 1 and 2): the box starts empty and the form is complete without
// it. The form carries the page address, the language and the id and version of the consent wording shown.
// It never carries an IP address: the browser cannot know it honestly, so the server records it in Part 2.
import type { ReactNode } from "react";
import { ATTRIBUTION_KEYS } from "@/lib/attribution";
import type { ApplyFieldId } from "@/sites/schema";
import type { View } from "./context";
import { Draft } from "./Draft";
import { Linked } from "./Linked";

export const CONSENT_WORDING = "JOB-SMS-01";

/** The first sentence and the rest, split at the first ". "; lead + " " + rest is the text again. */
export function splitLead(text: string): [string, string] {
  const end = text.indexOf(". ");
  return end < 0 ? [text, ""] : [text.slice(0, end + 1), text.slice(end + 2)];
}

export function ApplyForm({ view, renderedAt }: { view: View; renderedAt: number }) {
  const { site, locale, t, attribution, href } = view;
  const words = t.form;
  const consent = site.legalCopy[CONSENT_WORDING];
  const [lead, more] = splitLead(consent[locale]);
  const english = site.legalCopy["JOB-ENG-01"];
  const firstContact = site.legalCopy["JOB-FRM-01"];

  const input = (name: ApplyFieldId, props: React.InputHTMLAttributes<HTMLInputElement>) => (
    <div className="field" key={name}>
      <label htmlFor={`apply-${name}`}>{words[name as keyof typeof words]}</label>
      <input id={`apply-${name}`} name={name} {...props} />
    </div>
  );
  const yesNo = (name: "cdl_a" | "dump_experience") => (
    <fieldset className="field choice" key={name}>
      <legend>{words[name]}</legend>
      <div className="choice-row">
        {(["yes", "no"] as const).map((answer) => (
          <label key={answer}>
            <input type="radio" name={name} value={answer} />
            {words[answer]}
          </label>
        ))}
      </div>
    </fieldset>
  );

  const fields: Record<Exclude<ApplyFieldId, "sms_consent">, () => ReactNode> = {
    first_name: () => input("first_name", { type: "text", autoComplete: "given-name", maxLength: 80, required: true }),
    last_name: () => input("last_name", { type: "text", autoComplete: "family-name", maxLength: 80, required: true }),
    mobile: () => input("mobile", { type: "tel", inputMode: "tel", autoComplete: "tel", maxLength: 30, required: true }),
    email: () => input("email", { type: "email", inputMode: "email", autoComplete: "email", maxLength: 120 }),
    city: () => input("city", { type: "text", autoComplete: "address-level2", maxLength: 80, required: true }),
    cdl_a: () => yesNo("cdl_a"),
    years_class_a: () => input("years_class_a", { type: "number", inputMode: "numeric", min: 0, max: 60 }),
    dump_experience: () => yesNo("dump_experience"),
    earliest_start: () => input("earliest_start", { type: "date" }),
    how_heard: () => (
      <div className="field" key="how_heard">
        <label htmlFor="apply-how_heard">{words.how_heard}</label>
        <select id="apply-how_heard" name="how_heard" defaultValue="">
          <option value="">{words.choose}</option>
          {site.apply.howHeard.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label[locale]}
            </option>
          ))}
        </select>
        <Draft on={site.apply.howHeardDraft} label={t.draft} />
      </div>
    ),
  };

  return (
    <form className="form glass-lite on-light accent-tint" method="post" aria-labelledby="apply-title">
      {!site.intake.enabled && <p className="apply-closed">{words.closed}</p>}
      <p className="apply-note">
        {english[locale]} <Draft on={english.draft} label={t.draft} />
      </p>
      <div className="apply-grid">
        {site.apply.fields.map((name) => (name === "sms_consent" ? null : fields[name]()))}
      </div>
      {site.apply.fields.includes("sms_consent") && (
        <label className="consent">
          <input type="checkbox" name="sms_consent" value="yes" />
          <span>
            {/* One compact block, same words: the first sentence is the ticked line, the rest sits under it
                in smaller type. Layout only: the label still reads the whole text, so the stamp is unchanged. */}
            <span className="consent-lead">
              <Linked text={lead} links={consent.links} locale={locale} href={href} />
            </span>
            {more && (
              <>
                {" "}
                <span className="consent-more">
                  <Linked text={more} links={consent.links} locale={locale} href={href} />
                </span>
              </>
            )}{" "}
            <Draft on={consent.draft} label={t.draft} />
          </span>
        </label>
      )}
      <p className="apply-note">
        {firstContact[locale]} <Draft on={firstContact.draft} label={t.draft} />
      </p>
      <input type="hidden" name="page_path" value={view.path} />
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="consent_wording_id" value={CONSENT_WORDING} />
      {/* Empty unless the label on this page is the signed wording. */}
      <input type="hidden" name="consent_wording_version" value={consent.version} />

      <div className="hp" aria-hidden="true">
        <label>
          Website
          <input type="text" name="website" tabIndex={-1} autoComplete="off" />
        </label>
      </div>
      <input type="hidden" name="rendered_at" value={renderedAt} />
      {ATTRIBUTION_KEYS.map((key) => (
        <input type="hidden" key={key} name={key} value={attribution.values[key] ?? ""} />
      ))}
      <input type="hidden" name="landing_path" value={attribution.landingPath ?? ""} />
      <input type="hidden" name="purpose" value="recruiting" />
      <input type="hidden" name="form_version" value={site.apply.formVersion} />

      <p className="apply-fallback">
        {site.contact ? site.apply.fallback[locale] : t.contact.pending}
        {site.contact && <Draft on={site.apply.fallback.draft} label={t.draft} />}
      </p>
    </form>
  );
}
