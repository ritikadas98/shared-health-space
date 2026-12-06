import { ScanText } from "lucide-react";
import { countOf } from "../lib/format";
import type { Coverage } from "../lib/types";

/** Always shown, word for word, whether or not anything is hidden. So it gives nothing away. */
export const PRIVATE_SENTENCE = "The patient may keep some papers private.";

/** A thin bar saying what was read and what was not. The counts come from getView. */
export function CoverageLine({ coverage }: { coverage: Coverage }) {
  const read = `${countOf(coverage.papersRead, "paper", "papers")} read.`;
  const unreadable =
    coverage.unreadableParts > 0
      ? `${countOf(coverage.unreadableParts, "part", "parts")} could not be read.`
      : null;

  return (
    <p className="flex items-start gap-2 rounded-xl bg-surface-soft px-3 py-2 text-xs text-ink-muted">
      <ScanText aria-hidden="true" className="mt-px size-3.5 shrink-0" strokeWidth={2} />
      <span>
        <span className="font-medium text-ink">{read}</span> {unreadable} {PRIVATE_SENTENCE}
      </span>
    </p>
  );
}
