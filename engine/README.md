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
5. Pay text stays a placeholder until `payTextVersion` names the approved wording, and even then
   only a vacancy's pay line may carry a dollar amount or a rate ("per hour", "a week", "cpm",
   "per mile", "weekly", and the Spanish forms). Anywhere else the build fails, until Legal rules
   on how pay may be stated.
6. `intake.siteToken` is always `null`. No secret belongs in a site config.
7. `npm run build`. A bad config stops it and says which field.

## The identity flag

`legal.publicIdentityCleared` decides whether the company is named anywhere: pages, titles,
search data, generated files.

- **Off (default):** the name reads `[Employer]`, the logo, affiliation line and own host are
  hidden, and the site is noindex with an empty sitemap.
- **On:** only after Legal has cleared the public identity in writing. The same edit records
  `legal.clearedBy` (who) and `legal.clearedRef` (the document), sets the exact `legal.legalName`
  and a real `seo.canonicalHost`. The build refuses the flag without them. Only Carlos pushes it,
  with that paper in hand.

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
  the affiliation line, the SEO text, the apply fallback, next steps and consent label, each vacancy,
  and each vacancy's pay line.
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
