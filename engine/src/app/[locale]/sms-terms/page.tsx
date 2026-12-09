import { pageMetadata, renderPage, type PageProps } from "@/server/page";

export const generateMetadata = (props: PageProps) => pageMetadata({ page: "sms-terms" }, props);

export default function Page(props: PageProps) {
  return renderPage({ page: "sms-terms" }, props);
}
