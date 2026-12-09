// A neutral placeholder mark in the site's accent. No company has a logo here yet.
import { publicSiteFor } from "@/server/request";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const site = await publicSiteFor(request.headers.get("x-engine-site"));
  if (!site) return new Response("Not found", { status: 404 });
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="7" fill="${site.accent}"/><path d="M8 20h16" stroke="#fff" stroke-width="3.5" stroke-linecap="round"/></svg>`;
  return new Response(svg, { headers: { "Content-Type": "image/svg+xml", "Cache-Control": "private, max-age=300" } });
}
