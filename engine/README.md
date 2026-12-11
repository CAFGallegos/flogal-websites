# Website Engine (`flogal-sites`)

One Next.js app that renders company websites from configuration. The `Host` header picks the
company. It is the only folder in this repository with a build step, and it deploys as its own
Vercel project. The five static sites do not depend on it.

Today it holds one company, as an unpublished driver-jobs draft: noindex, no domain, no name,
and a form that cannot send.

## Run it

    cd engine
    npm ci
    npm run build
    ENGINE_PREVIEW_SITE=<site key> npm start     # http://localhost:3000
    npm run check                                # lint, types, build, unit and browser tests

`npm run dev` works too. Pages run under a nonce Content-Security-Policy, so every page is
rendered per request.

## Layout

| Path | What it holds |
|---|---|
| `sites/<key>.json` | Everything a company's site says. Validated on every build. |
| `sites/domains.json` | Which host serves which company. Empty until a domain is approved. |
| `sites/registry.ts` | One import per company. |
| `src/sites/` | Config types and validator, identity gate, loader. |
| `src/tenancy/`, `src/middleware.ts` | Host to company, language, 404 and redirects. |
| `src/templates/trucking-company-v1/` | The template. Look: `../docs/design-standard.md`. |
| `public/templates/` | The template's layout CSS. |
| `tools/stamp.mjs` | `npm run stamp`: prints the approval stamp for a block of copy (see below). |
| `tools/copy-shared.mjs` | Copies the root `shared/` CSS and fonts into `public/shared/` (generated, ignored by git), plus a photo only when a site config names it. No logo is ever copied, so no Flogal logo is served from here, and the validator refuses `brand.logoPath` until Legal rules on affiliation. |
| `docs/glossary.md` | Spanish rules and terms. |

Edit shared styles in the root `shared/` folder only.

## Add a company

1. Copy a file in `sites/` to `sites/<key>.json`. The key is lowercase and never shows on a page.
2. Add one import and one entry in `sites/registry.ts`.
3. Write `{employer}`, `{phone}` and `{email}` in copy. Never type the company name, and never a
   DOT or MC number: the build fails.
4. Unknown facts stay `[PENDING: who]` or `[LEGAL PENDING]`. Do not invent them.
5. Pay text stays a placeholder until `payTextVersion` names the approved wording and it is stamped
   with no `[TOKEN]` left in it (fill Legal's `JOB-PAY-01` form first), and even then
   only a vacancy's pay line may carry a dollar amount or a rate ("per hour", "a week", "cpm",
   "per mile", "weekly", and the Spanish forms). Anywhere else the build fails, until Legal rules
   on how pay may be stated.
6. `intake.siteToken` is always `null`. No secret belongs in a site config.
7. `npm run build`. A bad config stops it and says which field.

## New company site (checklist)

What it takes today to stand up a second company on `trucking-company-v1`, with its own look and
no code. The template, the gates and the tests are shared; only the config file differs.

1. **Config.** Copy `sites/rrtl.json` to `sites/<key>.json`, set `siteKey` and `companyId` (the
   company's id in the apps platform; never guess it), and follow "Add a company" above. Leave
   `legal.publicIdentityCleared` off, `brand.logoPath` null, `approvals` `{}`, and `domains.json`
   unchanged.
2. **Look.** Presentation keys, all optional; leaving one out keeps the default:
   - `brand.accent`: one `#RRGGBB`. The text inks are derived so it stays readable on light and
     dark grounds. Use the standard's colours (`docs/design-standard.md` section 1).
   - `layout.homeSections`: which home sections show, in order, from `"proof"`, `"offer"`,
     `"steps"` (default all three in that order). The proof strip sits in the hero while it comes
     first; anywhere else it is its own dark band. An empty list leaves the hero alone.
   - `layout.hero`: `"left"` (default) or `"center"`.
   - `layout.density`: `"comfortable"` (default) or `"compact"`.
   The validator refuses anything else under `layout`. Not keys, on purpose: fonts (the five
   sites' one stack, Satoshi with JetBrains Mono for data), the footer groups (the Legal group with
   the privacy notice and text terms is on every site) and the button style (the standard's
   primary and glass buttons).
3. **Legal clears, before the flag.** Legal's seven blocks (`legalCopy`) as Legal wrote them for
   this company, the affiliation ruling (before any logo), and the written identity clearance
   with its three references ("The identity flag").
4. **Carlos stamps.** Every block of copy is stamped with `npm run stamp` only after its owner
   signs it ("Copy approval"); until then it reads `[LEGAL PENDING]`. Layout keys are not copy and
   need no stamp.
5. **Preview.** `npm run build`, then
   `ENGINE_SHOW_UNAPPROVED=1 ENGINE_PREVIEW_SITE=<key> npm start` for the draft view (unsigned
   copy shown with a band), or without `ENGINE_SHOW_UNAPPROVED` for what the public would see.
   `npm run check` validates every config listed in `sites/registry.ts`; its browser tests run against the `rrtl`
   preview (`playwright.config.ts`), so point them at the new key to test it in a browser.
6. **Domain day** stays its own step (see "Which host shows what").

Proof it works: `tests/fixtures/site.ts` `reuseSite()` is a second fictional company with a
different accent, section order, one section off, a centred hero and compact density, and
`tests/unit/reuse.test.tsx` runs both fictional sites through the same template and gates.

Needs code, not keys: a different page structure (other routes, another form, a photo-led hero
for a company with no hero photo) is a second template folder under `src/templates/`, listed in
the schema's `template` values. Not built.

## The identity flag

`legal.publicIdentityCleared` decides whether the company is named anywhere: pages, titles,
search data, generated files.

- **Off (default):** the name reads `[Employer]`, the logo and own host are hidden, the site is
  noindex with an empty sitemap, and every spelling of the name inside Legal's blocks (which are
  stored word for word) is replaced by `[Employer]` (see "Legal's blocks").
- **On:** only after Legal has cleared the public identity in writing. The same edit records three
  references, sets the exact `legal.legalName`, a real `seo.canonicalHost` and a value for every token
  Legal's blocks use. The build refuses the flag without them. Only Carlos pushes it, with the papers
  in hand. The references (02 Legal, 2026-12-10), for the `rrtl` site:
  - `legal.clearedBy`: `John Pletcher, Manager, RRTL LLC`
  - `legal.clearedRef`: the signed Careers Website Authorization RRTL-WEB-01, by file name and date
  - `legal.legalRef`: `LEGAL-2026-12-10-rrtl-driver-jobs-site-answers.md, 2026-12-10`
- `legal.usdot` (digits) shows in the footer only with the flag on **and** `legal.showUsdot: true`.
  Off by default; John and Carlos decide. Copy still may not carry a DOT or MC number.

The flag also gates `contact.phone`, `contact.address`, `contact.email` and `contact.hours`: a phone
number identifies the company as surely as its name. Off, the pages show one generic line instead,
and `{phone}` and `{email}` in copy read `[Phone]` and `[Email]`. While the flag is off, the
validator also refuses a phone number, an email address or the configured street line typed straight
into any other copy: use the tokens.

## Copy approval (the gate on every claim)

Free copy can say things Legal has not cleared: pay, home time, equipment, benefits, who may apply.
No list of phrases can catch all of that, so the gate is a stamp, not a pattern.

- Every block of copy has an id (see `src/sites/approval.ts`): each line of the hero, each proof,
  offer, proposition, requirement and step block, the careers intro and response, office hours,
  the SEO text, the apply fallback, next steps, each vacancy, each vacancy's pay line, and each of
  Legal's blocks (see "Legal's blocks").
- A block's stamp lives in the site config's `approvals`, keyed by that id:
  `{ sha256, by, ref, at }`. `sha256` is the hash of the block's exact text (both languages, as stored).
- The public projection (`src/sites/public.ts`) shows a block only while its stamp matches. Edit one
  character and the block reads `[LEGAL PENDING]` again. No stamp, same. This holds with the identity
  flag on or off. A vacancy's pay line also needs its `payTextVersion`.
- The build refuses a stamp that does not match its text, a stamp for a block that does not exist, and
  the identity flag with any block unstamped.
- The word lists (pay wording) still run, only on blocks with no valid stamp, as an early warning. They
  are not the gate. The name, site key, credential and contact-detail checks still run on all copy:
  a stamp is not identity clearance.
- After Legal signs a block, Carlos runs
  `npm run stamp -- <site> "<block id>" --by "<who signed>" --ref "<the paper>"` and pastes what it prints
  into `approvals`. `npm run stamp -- <site> --list` shows where every block stands. The command
  prints and writes nothing.

## Legal's blocks

`legalCopy` holds Legal's wording word for word, English and Spanish, keyed by Legal's id, with
Legal's version. Never edit it for style or length: if a block does not fit, the template changes.

| Id | Where it shows | Stamp |
|---|---|---|
| `JOB-SMS-01` | the text-consent checkbox label (its two phrases link to `/sms-terms` and `/privacy`) | 02 Legal |
| `JOB-AFF-01` | the footer of every page | 02 Legal |
| `JOB-EEO-01` | the careers page and the position page | 02 Legal |
| `JOB-ENG-01` | the top of the form (both languages), and the footer of Spanish pages without a form | 02 Legal |
| `JOB-FRM-01` | under the form's fields | 02 Legal |
| `JOB-PRV-01` | `/privacy` and `/es/privacy`, Legal's headings as written | 02 Legal |
| `JOB-SMS-T1` | `/sms-terms` and `/es/sms-terms`, Legal's headings as written | 02 Legal |
| `JOB-PAY-01` | nowhere: Legal's pay form with its gaps. A vacancy's `payText` is filled from it with RRTL's numbers and then stamped by John | none |

`messaging.JOB-SMS-02` (first text, HELP, STOP) is stored for the text program and shown nowhere.

- Each block is stamped like any other (`npm run stamp -- rrtl "JOB-AFF-01" ...`); its version is part of
  what is signed. The link phrases are part of the signed text; where they point is configuration.
- Tokens (`[EFFECTIVE_DATE]`, `[RRTL PHONE]`, ...) stay in the stored text, so the stamp covers the
  text with its gaps. `legal.tokens` gives each its kind, value and placeholder. Values show only with
  the flag on; until then, or while a value is empty, the placeholder shows. `[RRTL HIRING EMAIL]` is
  `jobs@rrtltrucking.com` already; the date, address, phone and sending number are filled on domain day.
- Legal's text names the company, so the build checks the name rules on what the identity gate leaves
  of it: a spelling the gate would miss fails the build.
- A pay line that still holds a `[TOKEN]` never shows outside the draft view, and cannot be stamped.

**Reading the draft.** With `ENGINE_SHOW_UNAPPROVED=1`, the preview draft shows unapproved copy as
written, each block with a "DRAFT: not approved" band, so John and Legal can read it. It is honoured
only on the preview draft and never when Vercel says production (`VERCEL_ENV=production`), whatever the
project URL. It never lifts the identity gate: the name, contact details and SEO text stay hidden.
Set it on Preview deployments only.

## Which host shows what

1. A host listed in `sites/domains.json` serves its company; an alias redirects to the canonical
   host. A site whose flag is off may not appear in `domains.json` (a host name names the company),
   and an alias for such a site answers a bare 404, never a redirect.
2. Otherwise, `ENGINE_PREVIEW_SITE=<key>` serves that draft, noindex, only on: Vercel preview and
   development deployments; Vercel production **while the project's production URL ends in
   `.vercel.app`**; or `localhost` off Vercel.
3. Anything else gets a plain 404 with no hint.

**Domain day:** add the host to `sites/domains.json`, **remove `ENGINE_PREVIEW_SITE` from the
Vercel project**, then connect the domain.

- `rrtl`: the host is **`rrtltrucking.com`** (bought 2026-12-10). It is not in `domains.json` yet: the
  build refuses a host for a site whose flag is off. The same edit sets `seo.canonicalHost`, the token
  values (effective date, mailing address, phone, sending number) and moves `contact.email` to
  `jobs@rrtltrucking.com`.

## Vercel settings

- Project `flogal-sites`, this repository, **Root Directory** `engine`, framework Next.js.
- **Include files outside the root directory in the Build Step:** on (the build reads `../shared`).
- **Node.js Version:** 24.x.
- **Deployment Protection:** Vercel Authentication, **All Deployments**.
- **Environment variables:** `ENGINE_PREVIEW_SITE` for Production and Preview. `ENGINE_SHOW_UNAPPROVED=1`
  for Preview only (it is ignored in Production anyway).
- **Enable access to System Environment Variables:** on.
- No domain and no DNS until Legal clears the identity.

`vercel.json` skips the build when neither `engine/` nor `shared/` changed. Keep
`engine/.vercelignore`: it is what lets this project upload its own folder while the root
`.vercelignore` keeps `engine/` off flogalhq.com.

## Versions

Exact pins in `package.json`: Next.js 15, React 19, TypeScript 5, Node 24. `overrides.postcss`
lifts the copy Next.js pins past a published advisory; drop it once Next.js ships a fixed one.
Check with `npm audit` after any change.

## Not built yet

- Sending applications. The form has no submit control, and `intake.enabled` fails the build.
- Loading configs from the database (`supabaseLoader` in `src/sites/loader.ts` is a stub).
- The company's own photos. `home.heroPhoto` is `null`. A photo goes in the root
  `shared/photos/` and is named there; no code changes. Then check contrast with that picture
  (`../docs/design-standard.md` section 6): the desktop shade assumes the left side of the photo
  is dark, and a bright one leaves the words under the numbers. A picture that shows a company
  name, a DOT or MC number or a plate is not usable.
