// Copy approval. A block of copy may reach a page only while its stamp's hash matches
// the exact text now in the config. The stamp is made after Legal signs (`npm run stamp`),
// so editing one character takes the block back to its placeholder.
//
// Plain code with no project imports at run time: tools/stamp.mjs loads this file directly.
import { createHash } from "node:crypto";
import type { SiteConfig } from "./schema";

export interface Stamp {
  sha256: string;
  by: string;
  ref: string;
  at: string;
}

/**
 * Legal's blocks the template shows, by Legal's own id. Each is one block of copy, stored word for word
 * (EN and ES) with its version, and stamped by Legal. Its id is also its key in `approvals`.
 */
export const LEGAL_BLOCKS = ["JOB-SMS-01", "JOB-AFF-01", "JOB-EEO-01", "JOB-ENG-01", "JOB-FRM-01", "JOB-PRV-01", "JOB-SMS-T1"] as const;
/** Legal's forms: kept word for word with their tokens, never shown and never stamped as they stand. */
export const LEGAL_FORMS = ["JOB-PAY-01"] as const;

/** One block of copy: its id (the key in `approvals`) and every config string it covers. */
export interface Unit {
  /** The site it belongs to: a stamp made for one site approves nothing on another. */
  site: string;
  id: string;
  leaves: [path: string, value: string | null][];
}

type Pair = { en: string; es: string };

const pair = (base: string, value: Pair): Unit["leaves"] => [
  [`${base}.en`, value.en],
  [`${base}.es`, value.es],
];
const block = (base: string, value: { title: Pair; body: Pair }): Unit["leaves"] => [
  ...pair(`${base}.title`, value.title),
  ...pair(`${base}.body`, value.body),
];

/** Every block of free copy in a config. A string field of the config is in one of these, or on the list in tests/unit/approval.test.ts. */
export function units(site: SiteConfig): Unit[] {
  const out: Unit[] = [];
  const add = (id: string, leaves: Unit["leaves"]) => out.push({ site: site.siteKey, id, leaves });

  add("home.eyebrow", pair("home.eyebrow", site.home.eyebrow));
  add("home.title", pair("home.title", site.home.title));
  add("home.lede", pair("home.lede", site.home.lede));
  if (site.home.heroPhoto) {
    const photo = site.home.heroPhoto;
    add("home.heroPhoto", [
      ...pair("home.heroPhoto.caption", photo.caption),
      ...(photo.note ? pair("home.heroPhoto.note", photo.note) : []),
    ]);
  }
  site.home.proof.forEach((b, i) => add(`home.proof[${i}]`, block(`home.proof[${i}]`, b)));
  site.home.offer.forEach((b, i) => add(`home.offer[${i}]`, block(`home.offer[${i}]`, b)));

  add("careers.intro", pair("careers.intro", site.careers.intro));
  site.careers.proposition.forEach((b, i) => add(`careers.proposition[${i}]`, block(`careers.proposition[${i}]`, b)));
  site.careers.requirements.forEach((b, i) => add(`careers.requirements[${i}]`, block(`careers.requirements[${i}]`, b)));
  site.careers.steps.forEach((b, i) => add(`careers.steps[${i}]`, block(`careers.steps[${i}]`, b)));
  add("careers.response", pair("careers.response", site.careers.response));

  add("contact.hours", pair("contact.hours", site.contact.hours));
  // The version is part of what Legal signed. Link targets are configuration, not copy (the phrases are in the text).
  for (const id of LEGAL_BLOCKS) {
    const legal = site.legalCopy[id];
    add(id, [[`legalCopy.${id}.version`, legal.version], ...pair(`legalCopy.${id}`, legal)]);
  }
  add("seo.title", pair("seo.title", site.seo.title));
  add("seo.description", pair("seo.description", site.seo.description));

  add("forms.apply.fallback", pair("forms.apply.fallback", site.forms.apply.fallback));
  add("forms.apply.nextSteps", pair("forms.apply.nextSteps", site.forms.apply.nextSteps));
  add(
    "forms.apply.howHeard",
    site.forms.apply.howHeard.flatMap((o, i) => [
      [`forms.apply.howHeard[${i}].value`, o.value] as [string, string],
      ...pair(`forms.apply.howHeard[${i}].label`, o.label),
    ]),
  );

  site.vacancies.forEach((v, i) => {
    const at = `vacancies[${i}]`;
    add(`vacancies.${v.slug}`, [
      [`${at}.slug`, v.slug],
      ...pair(`${at}.title`, v.title),
      [`${at}.city`, v.city],
      [`${at}.state`, v.state],
      [`${at}.employmentType`, v.employmentType],
      ...pair(`${at}.scheduleText`, v.scheduleText),
      ...v.requirements.flatMap((r, j) => pair(`${at}.requirements[${j}]`, r)),
      [`${at}.descriptionEn`, v.descriptionEn],
      [`${at}.descriptionEs`, v.descriptionEs],
      [`${at}.datePosted`, v.datePosted],
      [`${at}.validThrough`, v.validThrough],
      [`${at}.identifier`, v.identifier],
    ]);
    // The pay line is its own block: Legal rules on pay separately, and the version label is part of what is signed.
    add(`vacancies.${v.slug}.payText`, [...pair(`${at}.payText`, v.payText), [`${at}.payTextVersion`, v.payTextVersion]]);
  });
  return out;
}

/**
 * The hash a stamp must carry: sha256 of the exact strings as stored (before {employer} is filled in),
 * bound to the site, the block's id and the name of every string. The same words stamped for another
 * block, another vacancy, another position in a list or another site do not match.
 * The leading "v1" is the hash format: change it only with a plan to re-stamp everything.
 */
export function unitHash(unit: Unit): string {
  return createHash("sha256")
    .update(JSON.stringify(["v1", unit.site, unit.id, unit.leaves]))
    .digest("hex");
}

export type Approval = "approved" | "missing" | "stale";

/** Where each block stands. `stale` means a stamp exists but the text has changed since. */
export function approvalOf(site: SiteConfig): Map<string, { unit: Unit; status: Approval }> {
  const stamps = site.approvals;
  const out = new Map<string, { unit: Unit; status: Approval }>();
  for (const unit of units(site)) {
    const stamp = Object.hasOwn(stamps, unit.id) ? stamps[unit.id] : undefined;
    out.set(unit.id, { unit, status: !stamp ? "missing" : stamp.sha256 === unitHash(unit) ? "approved" : "stale" });
  }
  return out;
}
