import { sitemapXml } from "@/lib/sitemap";
import { publicSiteFor } from "@/server/request";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const site = await publicSiteFor(request.headers.get("x-engine-site"));
  if (!site) return new Response("Not found", { status: 404 });
  return new Response(sitemapXml(site, request.headers.get("x-engine-indexable") === "1"), {
    headers: { "Content-Type": "application/xml; charset=utf-8" },
  });
}
