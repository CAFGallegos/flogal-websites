// Server only. The site for this request, as the middleware decided it.
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { siteLoader } from "@/sites/loader";
import { toPublicSite, type PublicSite } from "@/sites/public";

export async function publicSiteFor(siteKey: string | null, draft = false): Promise<PublicSite | null> {
  const config = siteKey ? await siteLoader.load(siteKey) : null;
  return config ? toPublicSite(config, { draft }) : null;
}

export async function requestSite() {
  const incoming = await headers();
  // The middleware strips any x-engine-* header a visitor sends and sets this one itself.
  const site = await publicSiteFor(incoming.get("x-engine-site"), incoming.get("x-engine-draft") === "1");
  if (!site) notFound();
  return { site, indexable: incoming.get("x-engine-indexable") === "1" };
}
