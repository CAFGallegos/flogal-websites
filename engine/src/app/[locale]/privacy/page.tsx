import { pageMetadata, renderPage, type PageProps } from "@/server/page";

export const generateMetadata = (props: PageProps) => pageMetadata({ page: "privacy" }, props);

export default function Page(props: PageProps) {
  return renderPage({ page: "privacy" }, props);
}
