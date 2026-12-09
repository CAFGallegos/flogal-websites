// Copies the root shared/ assets into public/shared/ (generated, gitignored).
// Runs before dev and build. Never hand-copy: edit the root shared/ folder only.
//
// Only css and fonts come across whole. A photo is copied one file at a time, and only when a site
// config names it. No logo is ever copied, so the Flogal logos are not served from the engine host
// (OPS, 2026-12-08: not until Legal rules on affiliation; validateSite also refuses brand.logoPath).
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { dirname, join, resolve, basename } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const source = resolve(here, "../../shared");
const target = resolve(here, "../public/shared");
const sitesDir = resolve(here, "../sites");

rmSync(target, { recursive: true, force: true });

for (const folder of ["css", "fonts"]) {
  const from = join(source, folder);
  if (!existsSync(from)) throw new Error(`copy-shared: missing ${from}`);
  cpSync(from, join(target, folder), { recursive: true });
}

const named = { photos: new Set() };
for (const file of readdirSync(sitesDir)) {
  if (!file.endsWith(".json") || file === "domains.json") continue;
  const site = JSON.parse(readFileSync(join(sitesDir, file), "utf8"));
  const hero = site.home?.heroPhoto;
  if (hero) for (const entry of [hero.src, ...hero.sources.map((s) => s.src)]) named.photos.add(basename(entry));
}
for (const [folder, names] of Object.entries(named)) {
  if (names.size) mkdirSync(join(target, folder), { recursive: true });
  for (const name of names) cpSync(join(source, folder, name), join(target, folder, name));
}

console.log(`copy-shared: css, fonts, ${named.photos.size} photo file(s) copied to public/shared/`);
