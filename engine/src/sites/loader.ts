// Server only. One interface, two sources: files today, the database later.
import { siteSources } from "@sites/registry";
import { validateSite, type SiteConfig } from "./schema";

export interface SiteLoader {
  load(siteKey: string): Promise<SiteConfig | null>;
}

/** Cache tag for a site, for revalidateTag() once configs come from the database. */
export const siteTag = (siteKey: string) => `site:${siteKey}`;

export const fileLoader: SiteLoader = {
  async load(siteKey) {
    if (!Object.hasOwn(siteSources, siteKey)) return null;
    const source: unknown = siteSources[siteKey as keyof typeof siteSources];
    const errors = validateSite(source);
    if (errors.length) throw new Error(`invalid site config: ${errors.join("; ")}`);
    return source as SiteConfig;
  },
};

/** Not wired. It arrives after the database publishes `public_sites_v`. */
export const supabaseLoader: SiteLoader = {
  async load() {
    throw new Error("the database site loader is not wired yet");
  },
};

export const siteLoader: SiteLoader = fileLoader;
