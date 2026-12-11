// Reads one of Legal's notices (stored as Legal wrote it, one line per line) into the parts a page
// marks up, without changing a character: serializeDoc(parseDoc(text)) === text, and a test holds it.
//   line 1               the title, as written
//   line 2               the version and effective-date line
//   "N. Heading"         a section heading (no full stop in it)
//   "N. Lead. Text"      a numbered line whose lead is its heading
//   "- Text"             a list item
//   anything else        a paragraph
export type DocBlock =
  | { kind: "heading"; text: string }
  | { kind: "lead"; lead: string; rest: string }
  | { kind: "list"; items: string[] }
  | { kind: "paragraph"; text: string };

export interface Doc {
  /** null when the text does not open with a title line (the page uses its own name then). */
  title: string | null;
  meta: string | null;
  /** Groups of blocks, one per blank-line-separated part of the text. */
  sections: DocBlock[][];
}

const HEADING = /^\d+\. [^.]+$/;
const LEAD = /^(\d+\. [^.]+\.) (.+)$/;

function blocksOf(part: string): DocBlock[] {
  const out: DocBlock[] = [];
  for (const line of part.split("\n")) {
    const last = out.at(-1);
    const lead = LEAD.exec(line);
    if (line.startsWith("- ")) {
      if (last?.kind === "list") last.items.push(line.slice(2));
      else out.push({ kind: "list", items: [line.slice(2)] });
    } else if (HEADING.test(line)) out.push({ kind: "heading", text: line });
    else if (lead) out.push({ kind: "lead", lead: lead[1]!, rest: lead[2]! });
    else out.push({ kind: "paragraph", text: line });
  }
  return out;
}

/** A title line, an optional version line, then the body after a blank line. */
const NOTICE = /^([^\n]+)(?:\n([^\n]+))?(?:\n\n([\s\S]+))?$/;

export function parseDoc(text: string): Doc {
  const notice = NOTICE.exec(text);
  if (!notice) return { title: null, meta: null, sections: text.split("\n\n").map(blocksOf) };
  return { title: notice[1]!, meta: notice[2] ?? null, sections: notice[3] === undefined ? [] : notice[3].split("\n\n").map(blocksOf) };
}

export function serializeDoc(doc: Doc): string {
  if (doc.title === null) return doc.sections.map((section) => section.map(line).join("\n")).join("\n\n");
  const head = doc.meta === null ? doc.title : `${doc.title}\n${doc.meta}`;
  return [head, ...doc.sections.map((section) => section.map(line).join("\n"))].join("\n\n");
}

function line(block: DocBlock): string {
  switch (block.kind) {
    case "heading":
    case "paragraph":
      return block.text;
    case "lead":
      return `${block.lead} ${block.rest}`;
    case "list":
      return block.items.map((item) => `- ${item}`).join("\n");
  }
}
