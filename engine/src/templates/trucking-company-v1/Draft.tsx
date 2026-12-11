// Marks copy that is not approved yet. Rendered only in the preview draft view
// (ENGINE_SHOW_UNAPPROVED, decided in the middleware); production never receives a `draft` mark.
/**
 * The template's own copy, shown as is. A block that is nothing but a gap ([LEGAL PENDING], or [PENDING: who] in the draft
 * view) is wrapped so it reads as a quiet placeholder instead of a heading or a claim. Same text; Legal's lines do not use it.
 */
export function Copy({ text }: { text: string }) {
  return /^\[(PENDING: [^[\]]+|LEGAL PENDING)\]$/.test(text) ? <span className="gap">{text}</span> : <>{text}</>;
}

export function Draft({ on, label }: { on?: boolean; label: string }) {
  return on ? (
    <span className="draft-band" role="note">
      {label}
    </span>
  ) : null;
}
