#!/usr/bin/env bash
# Stop gate for flogal-websites: a session cannot end on a red check.
# Always: check-links. When engine/ has uncommitted changes: the engine's full check too.
# Exit 2 sends the message back to Claude. Strict: the checks run on every stop, a retried stop included
# (stop_hook_active is not a pass), so a session ends only on green or when a person interrupts it.
cat >/dev/null
cd "$CLAUDE_PROJECT_DIR" 2>/dev/null || { echo "Stop gate: cannot open the project folder, so nothing is verified." >&2; exit 2; }
log=$(mktemp) || { echo "Stop gate: cannot make a log file, so nothing is verified." >&2; exit 2; }
trap 'rm -f "$log"' EXIT
fail() { echo "$1 is RED. Fix it before finishing." >&2; tail -n 40 "$log" >&2; exit 2; }
node scripts/check-links.mjs >"$log" 2>&1 || fail "check-links"
# New files count too, whatever status.showUntrackedFiles says; if git cannot answer, that is red, not clean.
changed=$(git status --porcelain --untracked-files=all -- engine 2>"$log") || fail "git status"
if [ -n "$changed" ]; then
  (cd engine && NEXT_TELEMETRY_DISABLED=1 NODE_OPTIONS=--max-old-space-size=4096 npm run check) >"$log" 2>&1 \
    || fail "engine npm run check"
fi
exit 0
