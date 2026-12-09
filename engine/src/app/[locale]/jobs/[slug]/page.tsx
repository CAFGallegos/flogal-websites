import { pageMetadata, renderPage, type PageProps } from "@/server/page";

const route = async (props: PageProps) => ({ page: "job" as const, slug: (await props.params).slug ?? "" });

export const generateMetadata = async (props: PageProps) => pageMetadata(await route(props), props);

export default async function Page(props: PageProps) {
  return renderPage(await route(props), props);
}
