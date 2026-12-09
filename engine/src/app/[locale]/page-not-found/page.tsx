// The site's 404. The middleware sends unknown addresses here with status 404.
import { renderPage, type PageProps } from "@/server/page";

export default function Page(props: PageProps) {
  return renderPage({ page: "not-found" }, props);
}
