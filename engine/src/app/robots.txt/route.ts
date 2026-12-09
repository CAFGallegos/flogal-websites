// Crawlers are let in only on a canonical host with the identity flag on.
import { publicSiteFor } from "@/server/request";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const site = await publicSiteFor(request.headers.get("x-engine-site"));
  if (!site) return new Response("Not found", { status: 404 });
  const open = request.headers.get("x-engine-indexable") === "1" && site.canonicalHost;
  const body = open
    ? `User-agent: *\nAllow: /\nSitemap: https://${site.canonicalHost}/sitemap.xml\n`
    : "User-agent: *\nDisallow: /\n";
  return new Response(body, { headers: { "Content-Type": "text/plain; charset=utf-8" } });
}
