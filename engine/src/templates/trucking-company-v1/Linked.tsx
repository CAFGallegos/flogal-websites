// Legal's text with its link phrases made into links to the site's own pages. The words are not
// changed: each phrase is found in the text and wrapped; a phrase that is not there links nothing.
import type { ReactNode } from "react";
import type { LegalLink, Locale } from "@/sites/schema";

export function Linked({ text, links, locale, href }: { text: string; links: LegalLink[]; locale: Locale; href: (path: string) => string }) {
  const spans = links
    .map((link) => ({ start: text.indexOf(link[locale]), length: link[locale].length, to: link.to }))
    .filter((span) => span.start >= 0 && span.length > 0)
    .sort((a, b) => a.start - b.start);
  const out: ReactNode[] = [];
  let at = 0;
  for (const span of spans) {
    if (span.start < at) continue; // overlapping phrases: the first one wins
    out.push(text.slice(at, span.start));
    out.push(
      <a key={span.start} href={href(`/${span.to}`)}>
        {text.slice(span.start, span.start + span.length)}
      </a>,
    );
    at = span.start + span.length;
  }
  out.push(text.slice(at));
  return <>{out}</>;
}
