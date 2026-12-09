// Every page address of every committed site, in both languages.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const sitesDir = join(process.cwd(), "sites");

export const siteKeys = readdirSync(sitesDir)
  .filter((f) => f.endsWith(".json") && f !== "domains.json")
  .map((f) => f.replace(/\.json$/, ""));

/**
 * A position's address exists only once its copy is stamped, or in the preview draft view
 * (`draft`, the second server). The default server lists only stamped positions.
 */
export function pagePaths(siteKey: string, draft = false): string[] {
  const site = JSON.parse(readFileSync(join(sitesDir, `${siteKey}.json`), "utf8")) as {
    vacancies: { slug: string; public: boolean }[];
    approvals: Record<string, unknown>;
  };
  const english = [
    "/", "/careers", "/contact", "/privacy", "/sms-terms",
    ...site.vacancies
      .filter((v) => v.public && (draft || Object.hasOwn(site.approvals, `vacancies.${v.slug}`)))
      .map((v) => `/jobs/${v.slug}`),
  ];
  return english.flatMap((p) => [p, p === "/" ? "/es" : `/es${p}`]);
}

export const WIDTHS = [390, 700, 861, 1024, 1440] as const;
