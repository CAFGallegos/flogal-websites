// The site's accent, as a stylesheet: the CSP allows no inline styles.
import { themeCss } from "@/lib/theme";
import { publicSiteFor } from "@/server/request";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const site = await publicSiteFor(request.headers.get("x-engine-site"));
  if (!site) return new Response("Not found", { status: 404 });
  return new Response(themeCss(site.accent), {
    headers: { "Content-Type": "text/css; charset=utf-8", "Cache-Control": "private, max-age=300" },
  });
}
