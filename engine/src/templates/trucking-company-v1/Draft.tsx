// Marks copy that is not approved yet. Rendered only in the preview draft view
// (ENGINE_SHOW_UNAPPROVED, decided in the middleware); production never receives a `draft` mark.
export function Draft({ on, label }: { on?: boolean; label: string }) {
  return on ? (
    <span className="draft-band" role="note">
      {label}
    </span>
  ) : null;
}
